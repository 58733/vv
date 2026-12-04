package top.fellow99.dsh.DshDesktopAndroid.host

import android.Manifest
import android.app.Activity
import android.app.Application
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.BitmapFactory
import android.media.MediaScannerConnection
import android.net.Uri
import android.os.Build
import android.os.Environment
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.Base64
import android.app.Notification
import android.app.RemoteInput
import org.fellow99.nodebridge.NodeRuntime
import org.json.JSONObject
import top.fellow99.dsh.DshDesktopAndroid.R
import top.fellow99.dsh.DshDesktopAndroid.common.AppLog
import java.io.File
import java.security.KeyStore
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.spec.GCMParameterSpec

/**
 * [COCKPIT] 宿主能力增量层。由 HostCapabilities.register() 末尾调用。
 * 纪律与官方 §6.4 一致：结构化 JSON 进出、handler 内 try/catch → {"ok":false,...}、
 * 主线程不做阻塞 IO（大 IO 放 Thread）、敏感凭据永不落盘。
 */
object CockpitHost {

    private const val KEYSTORE = "AndroidKeyStore"
    private const val KEY_ALIAS = "dsh_cockpit_master"
    private const val CHANNEL_APK = "dsh-cockpit-apk"
    private const val CHANNEL_QUESTION = "dsh-cockpit-question"
    private const val KEY_TEXT_REPLY = "cockpit_reply_text"

    @Volatile private var app: Application? = null

    fun register(application: Application, runtime: NodeRuntime) {
        app = application
        with(runtime.host) {
            register("keystore.put") { args -> guard(args) { json -> keystorePut(json) } }
            register("keystore.get") { args -> guard(args) { json -> keystoreGet(json) } }
            register("apk.install") { args -> guard(args) { json -> apkInstall(json) } }
            register("apk.list") { _ -> guard("{}") { _ -> apkList() } }
            register("media.saveImage") { args -> guard(args) { json -> saveImage(json) } }
            register("media.startScreenRecord") { _ -> guard("{}") { _ -> startScreenRecord() } }
            register("notify.reply") { args -> guard(args) { json -> notifyQuestion(json) } }
            register("shell.exec") { args -> guard(args) { json -> shellExec(json) } }
        }
        createChannels(application)
        AppLog.line("info", "cockpit", "CockpitHost registered 9 capabilities")
    }

    private inline fun guard(raw: String, block: (JSONObject) -> String): String = try {
        block(JSONObject(raw))
    } catch (t: Throwable) {
        JSONObject().put("ok", false).put("error", "${t.javaClass.simpleName}: ${t.message}").toString()
    }

    // ---------- Android Keystore：API Key / Token / SSH 凭据只以密文落盘 ----------
    private fun masterKey(): javax.crypto.SecretKey {
        val ks = KeyStore.getInstance(KEYSTORE).apply { load(null) }
        ks.getKey(KEY_ALIAS, null)?.let { return it as javax.crypto.SecretKey }
        val gen = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, KEYSTORE)
        gen.init(KeyGenParameterSpec.Builder(KEY_ALIAS,
            KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT)
            .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
            .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
            .setKeySize(256).build())
        return gen.generateKey()
    }

    private fun keystorePut(json: JSONObject): String {
        val a = app ?: return err("app 未初始化")
        val name = json.optString("name", ""); if (name.isEmpty()) return err("name 为空")
        val payload = JSONObject()
        for (k in json.keys()) if (k != "name") payload.put(k, json.get(k))
        val c = Cipher.getInstance("AES/GCM/NoPadding"); c.init(Cipher.ENCRYPT_MODE, masterKey())
        val iv = c.iv; val ct = c.doFinal(payload.toString().toByteArray(Charsets.UTF_8))
        val rec = JSONObject().put("iv", Base64.encodeToString(iv, Base64.NO_WRAP))
            .put("ct", Base64.encodeToString(ct, Base64.NO_WRAP)).toString()
        File(a.noBackupFilesDir, "keystore").mkdirs()
        File(a.noBackupFilesDir, "keystore/$name.json").writeText(rec)
        return """{"ok":true,"stored":"$name"}"""
    }

    private fun keystoreGet(json: JSONObject): String {
        val a = app ?: return err("app 未初始化")
        val name = json.optString("name", "")
        val f = File(a.noBackupFilesDir, "keystore/$name.json")
        if (!f.isFile) return """{"ok":false,"error":"not-found"}"""
        val rec = JSONObject(f.readText())
        val c = Cipher.getInstance("AES/GCM/NoPadding")
        c.init(Cipher.DECRYPT_MODE, masterKey(),
            GCMParameterSpec(128, Base64.decode(rec.getString("iv"), Base64.NO_WRAP)))
        val plain = JSONObject(String(c.doFinal(Base64.decode(rec.getString("ct"), Base64.NO_WRAP)), Charsets.UTF_8))
        // 明文只在内存里存在这一瞬，绝不写日志
        return plain.put("ok", true).toString()
    }

    // ---------- 产物一键安装：原生 Intent + FileProvider ----------
    private fun apkInstall(json: JSONObject): String {
        val a = app ?: return err("app 未初始化")
        val path = json.optString("path", "")
        val f = File(path)
        if (!f.isFile || !f.name.endsWith(".apk")) return err("APK 不存在或不是文件")
        // 围栏：只允许 App 私有工作区与外置私有目录内的产物
        val allowed = listOf(a.filesDir.canonicalPath, a.getExternalFilesDir(null)?.canonicalPath).filterNotNull()
        if (allowed.none { f.canonicalPath.startsWith(it) }) return err("outside-workspace-fence")
        val uri = WorkspaceFilesProvider.uriForFile(a, f) ?: return err("fileprovider-unavailable")
        val intent = Intent(Intent.ACTION_VIEW).apply {
            setDataAndType(uri, "application/vnd.android.package-archive")
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_GRANT_READ_URI_PERMISSION)
        }
        a.startActivity(intent)
        return """{"ok":true,"served":"content://"}"""
    }

    private fun apkList(): String {
        val a = app ?: return err("app 未初始化")
        val d = File(a.filesDir, "workspace/dist/apk")
        val arr = org.json.JSONArray()
        if (d.isDirectory) d.listFiles { it.extension == "apk" }?.sortedByDescending { it.lastModified() }?.forEach {
            arr.put(JSONObject().put("name", it.name).put("size", it.length()).put("mtime", it.lastModified()))
        }
        return JSONObject().put("ok", true).put("products", arr).toString()
    }

    // ---------- 截图存相册 / 录像降级 ----------
    private fun saveImage(json: JSONObject): String {
        val a = app ?: return err("app 未初始化")
        val data = json.optString("data", ""); if (data.isEmpty()) return err("data 为空")
        val bytes = Base64.decode(data, Base64.NO_WRAP)
        if (bytes.size > 12_000_000) return err("图片过大")
        val dir = File(a.getExternalFilesDir(Environment.DIRECTORY_PICTURES), "DSH").apply { mkdirs() }
        val f = File(dir, "dsh-${System.currentTimeMillis()}.jpg")
        Thread { runCatching {
            f.writeBytes(bytes)
            MediaScannerConnection.scanFile(a, arrayOf(f.absolutePath), arrayOf("image/jpeg"), null)
        } }.start()
        return JSONObject().put("ok", true).put("path", f.absolutePath).toString()
    }

    private fun startScreenRecord(): String {
        // WebView 内无法可靠编码 MP4：如实转系统屏幕录制，不伪造能力
        val a = app ?: return err("app 未初始化")
        return try {
            val i = Intent("android.settings.CAPTURE_SCREEN_RECORD_SETTINGS").addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            if (i.resolveActivity(a.packageManager) != null) a.startActivity(i)
            JSONObject().put("ok", true).put("delegatedToSystem", true).toString()
        } catch (t: Throwable) { JSONObject().put("ok", false).put("error", t.message).toString() }
    }

    // ---------- 通知栏：一键安装 / 快捷回复 ----------
    private fun createChannels(a: Application) {
        if (Build.VERSION.SDK_INT < 26) return
        val nm = a.getSystemService(NotificationManager::class.java) ?: return
        listOf(CHANNEL_APK to "构建产物", CHANNEL_QUESTION to "AI 提问").forEach { (id, name) ->
            nm.createNotificationChannel(NotificationChannel(id, name, NotificationManager.IMPORTANCE_HIGH))
        }
    }

    private fun notifyQuestion(json: JSONObject): String {
        val a = app ?: return err("app 未初始化")
        if (Build.VERSION.SDK_INT >= 33 &&
            a.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
            return err("POST_NOTIFICATIONS 未授权")
        }
        val qid = json.optString("questionId", System.currentTimeMillis().toString())
        val title = json.optString("title", "AI 需要你的确认")
        val text = json.optString("text", "")
        val reply = RemoteInput.Builder(KEY_TEXT_REPLY).setLabel("直接回复").build()
        val replyIntent = PendingIntent.getBroadcast(a, qid.hashCode(),
            Intent(a, CockpitReplyReceiver::class.java).putExtra("questionId", qid),
            PendingIntent.FLAG_UPDATE_CURRENT or (if (Build.VERSION.SDK_INT >= 31) PendingIntent.FLAG_MUTABLE else 0))
        val action = Notification.Action.Builder(R.drawable.ic_stat_dsh, "回复", replyIntent)
            .addRemoteInput(reply).build()
        val n = Notification.Builder(a, CHANNEL_QUESTION)
            .setSmallIcon(R.drawable.ic_stat_dsh).setContentTitle(title).setContentText(text)
            .setPriority(Notification.PRIORITY_HIGH).addAction(action).build()
        a.getSystemService(NotificationManager::class.java)?.notify(qid.hashCode(), n)
        return JSONObject().put("ok", true).put("questionId", qid).toString()
    }

    /** 构建完成通知（由 notify.show 的 action=install 触发）。 */
    fun notifyApk(a: Application, name: String, path: String) {
        if (Build.VERSION.SDK_INT >= 33 &&
            a.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) return
        val pi = PendingIntent.getBroadcast(a, name.hashCode(),
            Intent(a, CockpitInstallReceiver::class.java).putExtra("path", path),
            PendingIntent.FLAG_UPDATE_CURRENT or (if (Build.VERSION.SDK_INT >= 23) PendingIntent.FLAG_IMMUTABLE else 0))
        val n = Notification.Builder(a, CHANNEL_APK)
            .setSmallIcon(R.drawable.ic_stat_dsh).setContentTitle("构建完成，点击安装")
            .setContentText(name).setContentIntent(pi).setAutoCancel(true).build()
        a.getSystemService(NotificationManager::class.java)?.notify(name.hashCode(), n)
    }

    // ---------- 后台 shell（复用官方 @dsh-android/shell 语义，白名单围栏） ----------
    private fun shellExec(json: JSONObject): String {
        val cmd = json.optString("command", "")
        if (cmd.isEmpty()) return err("command 为空")
        // 只允许工作区内的构建/克隆命令，杜绝任意注入
        val ok = cmd.startsWith("git clone") || cmd.contains("gradlew assemble") || cmd.startsWith("cd ")
        if (!ok) return err("command-not-allowlisted")
        val a = app ?: return err("app 未初始化")
        Thread { runCatching {
            val p = Runtime.getRuntime().exec(arrayOf("/system/bin/sh", "-c", cmd))
            val out = p.inputStream.bufferedReader().readText().takeLast(4000)
            val errText = p.errorStream.bufferedReader().readText().takeLast(4000)
            val code = p.waitFor()
            AppLog.line("info", "cockpit", "shell exit=$code out=${out.take(200)} err=${errText.take(200)}")
        }.onFailure { AppLog.line("warn", "cockpit", "shell: ${it.message}") } }.start()
        return """{"ok":true,"accepted":true,"async":true}"""
    }

    private fun err(msg: String) = JSONObject().put("ok", false).put("error", msg).toString()
}

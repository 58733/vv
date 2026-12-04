package top.fellow99.dsh.DshDesktopAndroid.host

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.net.Uri
import java.io.File

/** [COCKPIT] 通知栏「构建完成，点击安装」→ 原生 Intent 拉起系统安装器。 */
class CockpitInstallReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        val path = intent.getStringExtra("path") ?: return
        val f = File(path)
        if (!f.isFile) return
        val uri = WorkspaceFilesProvider.uriForFile(context.applicationContext, f) ?: return
        val i = Intent(Intent.ACTION_VIEW).apply {
            setDataAndType(uri, "application/vnd.android.package-archive")
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_GRANT_READ_URI_PERMISSION)
        }
        runCatching { context.startActivity(i) }
    }
}

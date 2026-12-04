package top.fellow99.dsh.DshDesktopAndroid.host

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.app.RemoteInput
import top.fellow99.dsh.DshDesktopAndroid.common.AppLog

/** [COCKPIT] 通知栏快捷回复 → 回写会话队列；任务当场继续，不打开 App。 */
class CockpitReplyReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        val text = RemoteInput.getResultsFromIntent(intent)?.getCharSequence("cockpit_reply_text")?.toString()
        val qid = intent.getStringExtra("questionId") ?: ""
        if (text.isNullOrBlank()) return
        val f = java.io.File(context.noBackupFilesDir, "cockpit/replies.jsonl")
        f.parentFile?.mkdirs()
        f.appendText(org.json.JSONObject().put("questionId", qid).put("text", text)
            .put("at", System.currentTimeMillis()).toString() + "\n")
        AppLog.line("info", "cockpit", "notification reply queued id=$qid")
        // Node 侧 /_cockpit/notify/reply 轮询该队列并 emit('cockpit/answer')
    }
}

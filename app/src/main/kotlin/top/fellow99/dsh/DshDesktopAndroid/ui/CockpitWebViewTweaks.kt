package top.fellow99.dsh.DshDesktopAndroid.ui

import android.app.Activity
import android.content.Context
import android.content.res.Configuration
import android.graphics.Color
import android.os.Build
import android.view.View
import android.webkit.JavascriptInterface
import android.webkit.WebView
import top.fellow99.dsh.DshDesktopAndroid.common.AppLog

/**
 * [COCKPIT] WebView 无痕伪装增量层。
 *
 * 纪律：不改官方 WebShellView 的导航围栏 / 渲染进程自愈 / 诊断页 / 版本门禁；
 * 这里只做视觉抹除、主题联动、启动过渡文案，以及官方已留的 index-inject CSS 之外的原生细节。
 * 本文件只用 API 1/21/23 起就有的字段与方法，避免低版本 ART 在类验证期找不到新类型而闪退。
 */
object CockpitWebViewTweaks {

    private const val DARK_BG = "#0F1115"
    private const val LIGHT_BG = "#F7F9FC"
    private const val DARK_STATUS = "#0F1115"
    private const val LIGHT_STATUS = "#E8EDF4"

    /** 官方 loadingStatus 的启动过渡文案：假装正在载入模型，不露解压/初始化痕迹。 */
    private val BOOT_COPY = arrayOf(
        "正在载入模型…", "校准上下文窗口…", "连接本地引擎…", "同步工作区…", "准备就绪"
    )

    @JvmStatic
    fun apply(context: Context, wv: WebView) {
        runCatching {
            wv.setBackgroundColor(Color.TRANSPARENT)
            wv.isScrollbarFadingEnabled = true
            wv.isVerticalScrollBarEnabled = false
            wv.isHorizontalScrollBarEnabled = false
            wv.scrollBarStyle = View.SCROLLBARS_INSIDE_OVERLAY
            wv.overScrollMode = View.OVER_SCROLL_NEVER          // 网页下拉刷新由原生 SwipeRefreshLayout 接管
            wv.isHapticFeedbackEnabled = false
            wv.isLongClickable = false
            wv.setOnLongClickListener { true }                  // 吞掉长按选中/网页右键菜单
            // 主题上报桥：Web UI 深/浅色变化 → 状态栏颜色无缝切换
            wv.addJavascriptInterface(ThemeBridge(context), "__cockpitTheme")
            applyStatusBar(context, isSystemDark(context))
        }.onFailure { AppLog.line("warn", "cockpit", "tweaks apply: ${it.message}") }
    }

    /** 官方 handleConfigurationChanged 里调用：系统深浅色切换时同步状态栏。 */
    @JvmStatic
    fun applyStatusBar(context: Context, dark: Boolean) {
        val activity = context as? Activity ?: return
        if (Build.VERSION.SDK_INT < 21) return
        runCatching {
            activity.window.statusBarColor = Color.parseColor(if (dark) DARK_STATUS else LIGHT_STATUS)
            if (Build.VERSION.SDK_INT >= 23) {
                // decorView.systemUiVisibility 是 API 起就有的字段，非 API30+ 新类型
                val v = activity.window.decorView
                val flags = v.systemUiVisibility
                v.systemUiVisibility = if (dark) {
                    flags and View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR.inv()
                } else {
                    flags or View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR
                }
            }
        }.onFailure { AppLog.line("warn", "cockpit", "statusbar: ${it.message}") }
    }

    @JvmStatic
    fun isSystemDark(context: Context): Boolean {
        val mask = context.resources.configuration.uiMode and Configuration.UI_MODE_NIGHT_MASK
        return mask == Configuration.UI_MODE_NIGHT_YES
    }

    /** 官方 showLoading(text) 里调用：把「正在启动…」换成模型载入过渡文案。 */
    @JvmStatic
    fun bootCopy(stage: Int): String = BOOT_COPY[stage.coerceIn(0, BOOT_COPY.lastIndex)]

    /** 供 Activity 层可选地把 WebView 包进原生 SwipeRefreshLayout（默认由 Tweaks 禁掉网页自身刷新）。 */
    @JvmStatic
    fun disableWebRefresh(wv: WebView) {
        runCatching { wv.overScrollMode = View.OVER_SCROLL_NEVER }
    }

    private class ThemeBridge(private val context: Context) {
        @JavascriptInterface
        fun onTheme(dark: Boolean) {
            (context as? Activity)?.runOnUiThread { applyStatusBar(context, dark) }
        }
        @JavascriptInterface
        fun onBackground(hex: String) {
            AppLog.line("info", "cockpit", "web theme bg=$hex")
        }
    }
}

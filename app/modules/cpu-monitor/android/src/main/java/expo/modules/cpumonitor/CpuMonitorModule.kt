package expo.modules.cpumonitor

import android.content.Intent
import android.os.Build
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class CpuMonitorModule : Module() {
  private val context get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  override fun definition() = ModuleDefinition {
    Name("CpuMonitor")

    Constant("source") { CpuSampler.source }

    Function("read") { CpuSampler.read() }

    // Samples taken by the background service, oldest first.
    Function("history") { CpuSampler.history() }

    // Call only while the app is on screen: Android forbids starting it from the background.
    Function("start") { intervalMs: Int ->
      val intent = Intent(context, CpuMonitorService::class.java)
        .putExtra(CpuMonitorService.EXTRA_INTERVAL, intervalMs.toLong())
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) context.startForegroundService(intent)
      else context.startService(intent)
      Unit
    }

    Function("stop") {
      context.stopService(Intent(context, CpuMonitorService::class.java))
      Unit
    }
  }
}

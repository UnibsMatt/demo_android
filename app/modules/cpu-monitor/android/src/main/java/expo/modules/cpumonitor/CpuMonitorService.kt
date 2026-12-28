package expo.modules.cpumonitor

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Intent
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper

/**
 * Keeps sampling while the app is in the background. JavaScript timers stop there, so the
 * sampling is native. Android requires the ongoing notification.
 */
class CpuMonitorService : Service() {
  private val handler = Handler(Looper.getMainLooper())
  private var interval = 1200L

  private val sample = object : Runnable {
    override fun run() {
      val value = CpuSampler.record()
      getSystemService(NotificationManager::class.java).notify(ID, notification(value))
      handler.postDelayed(this, interval)
    }
  }

  override fun onBind(intent: Intent?): IBinder? = null

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    if (intent?.action == ACTION_STOP) {
      stopSelf()
      return START_NOT_STICKY
    }
    interval = intent?.getLongExtra(EXTRA_INTERVAL, interval) ?: interval
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      getSystemService(NotificationManager::class.java).createNotificationChannel(
        NotificationChannel(CHANNEL, "Background monitor", NotificationManager.IMPORTANCE_LOW)
      )
    }
    val first = notification(CpuSampler.read())
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
      startForeground(ID, first, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE)
    } else {
      startForeground(ID, first)
    }
    handler.removeCallbacks(sample)
    handler.post(sample)
    return START_NOT_STICKY
  }

  override fun onDestroy() {
    handler.removeCallbacks(sample)
    CpuSampler.clearHistory()
    super.onDestroy()
  }

  private fun notification(value: Double): Notification {
    val open = PendingIntent.getActivity(
      this, 0, packageManager.getLaunchIntentForPackage(packageName), PendingIntent.FLAG_IMMUTABLE
    )
    val stop = PendingIntent.getService(
      this, 1, Intent(this, CpuMonitorService::class.java).setAction(ACTION_STOP), PendingIntent.FLAG_IMMUTABLE
    )
    val label = if (CpuSampler.source == "clock") "CPU clock" else "App CPU"
    @Suppress("DEPRECATION")
    val builder =
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) Notification.Builder(this, CHANNEL)
      else Notification.Builder(this)
    @Suppress("DEPRECATION")
    return builder
      .setSmallIcon(R.drawable.cpu_monitor_pulse)
      .setContentTitle("$label ${"%.1f".format(value)}%")
      .setContentText("Monitoring in the background")
      .setContentIntent(open)
      .setOngoing(true)
      .setOnlyAlertOnce(true)
      .addAction(0, "Stop", stop)
      .build()
  }

  companion object {
    const val EXTRA_INTERVAL = "interval"
    private const val ACTION_STOP = "stop"
    private const val CHANNEL = "cpu-monitor"
    private const val ID = 4201
  }
}

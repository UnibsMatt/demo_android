package expo.modules.cpumonitor

import android.os.Process
import android.os.SystemClock
import java.io.File

/**
 * Android 8+ blocks /proc/stat for apps, so the load of the whole phone cannot be read.
 * What can be read: the clock speed of each core and, where that is missing (emulators),
 * the CPU time used by this app.
 */
object CpuSampler {
  private const val MAX_HISTORY = 120
  private val cores = Runtime.getRuntime().availableProcessors()
  private val history = ArrayDeque<Double>()
  private var lastCpu = Process.getElapsedCpuTime()
  private var lastTime = SystemClock.elapsedRealtime()
  private var lastUsage = 0.0

  /** "clock" or "app" */
  val source: String by lazy { if (clockPercent() != null) "clock" else "app" }

  @Synchronized
  fun read(): Double = if (source == "clock") clockPercent() ?: 0.0 else appPercent()

  @Synchronized
  fun record(): Double = read().also {
    history.addLast(it)
    if (history.size > MAX_HISTORY) history.removeFirst()
  }

  @Synchronized
  fun history(): List<Double> = history.toList()

  @Synchronized
  fun clearHistory() = history.clear()

  /** Average over the cores of current clock / maximum clock. */
  private fun clockPercent(): Double? {
    val ratios = (0 until cores).mapNotNull { core ->
      val dir = "/sys/devices/system/cpu/cpu$core/cpufreq"
      val current = readNumber("$dir/scaling_cur_freq")
      val max = readNumber("$dir/cpuinfo_max_freq")
      if (current != null && max != null && max > 0) current / max else null
    }
    return if (ratios.isEmpty()) null else (ratios.average() * 100).coerceIn(0.0, 100.0)
  }

  private fun readNumber(path: String): Double? =
    try { File(path).readText().trim().toDoubleOrNull() } catch (e: Exception) { null }

  /** CPU time used by this app since the last reading, as a share of all cores. */
  private fun appPercent(): Double {
    val now = SystemClock.elapsedRealtime()
    val elapsed = now - lastTime
    if (elapsed < 200) return lastUsage // too short to measure
    val cpu = Process.getElapsedCpuTime()
    lastUsage = ((cpu - lastCpu) * 100.0 / (elapsed * cores)).coerceIn(0.0, 100.0)
    lastCpu = cpu
    lastTime = now
    return lastUsage
  }
}

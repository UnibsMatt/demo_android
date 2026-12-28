package expo.modules.vibrator

import android.content.Context
import android.media.AudioAttributes
import android.os.Build
import android.os.VibrationAttributes
import android.os.VibrationEffect
import android.os.Vibrator
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/**
 * React Native's Vibration does not say what a vibration is for, so Android treats short ones
 * as touch feedback and drops them when that is turned off. This one is marked as an alarm.
 */
class VibratorModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("StrongVibrator")

    // Returns false if the device has no vibrator.
    Function("vibrate") { durationMs: Int ->
      val context = appContext.reactContext ?: throw Exceptions.ReactContextLost()
      @Suppress("DEPRECATION")
      val vibrator = context.getSystemService(Context.VIBRATOR_SERVICE) as Vibrator
      if (!vibrator.hasVibrator()) return@Function false

      val alarm = AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM).build()
      val duration = durationMs.toLong()
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
        vibrator.vibrate(
          VibrationEffect.createOneShot(duration, VibrationEffect.DEFAULT_AMPLITUDE),
          VibrationAttributes.createForUsage(VibrationAttributes.USAGE_ALARM)
        )
      } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
        @Suppress("DEPRECATION")
        vibrator.vibrate(VibrationEffect.createOneShot(duration, VibrationEffect.DEFAULT_AMPLITUDE), alarm)
      } else {
        @Suppress("DEPRECATION")
        vibrator.vibrate(duration, alarm)
      }
      true
    }
  }
}

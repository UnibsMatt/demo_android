package expo.modules.mqtt

import android.os.Handler
import android.os.HandlerThread
import android.util.Base64
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import expo.modules.kotlin.records.Field
import expo.modules.kotlin.records.Record
import org.eclipse.paho.client.mqttv3.IMqttActionListener
import org.eclipse.paho.client.mqttv3.IMqttDeliveryToken
import org.eclipse.paho.client.mqttv3.IMqttToken
import org.eclipse.paho.client.mqttv3.MqttAsyncClient
import org.eclipse.paho.client.mqttv3.MqttCallback
import org.eclipse.paho.client.mqttv3.MqttConnectOptions
import org.eclipse.paho.client.mqttv3.MqttMessage
import org.eclipse.paho.client.mqttv3.persist.MemoryPersistence
import java.util.UUID

class Broker : Record {
  @Field val host: String = ""
  @Field val port: Int = 1883
  @Field val topic: String = ""
  @Field val username: String = "" // empty: connect without a login
  @Field val password: String = ""
}

/** Read-only MQTT client: it subscribes and never publishes. Nothing is written to storage. */
class MqttModule : Module() {
  private val thread = HandlerThread("mqtt-reader").apply { start() }
  private val handler = Handler(thread.looper)
  private var client: MqttAsyncClient? = null

  // Goes up on every connect/disconnect, so late callbacks of an old connection are ignored.
  @Volatile private var session = 0

  override fun definition() = ModuleDefinition {
    Name("MqttReader")
    Events("onStatus", "onMessage", "onTick")

    // Connects and keeps retrying until disconnect() or another connect().
    Function("connect") { broker: Broker ->
      val id = ++session
      handler.post {
        close()
        status(id, "connecting", null)
        open(id, broker)
        tick(id)
      }
      Unit
    }

    Function("disconnect") {
      session++
      handler.post { close() }
      Unit
    }

    OnDestroy {
      session++
      handler.post { close(); thread.quitSafely() }
    }
  }

  // JavaScript timers stop in the background; this lets it remove old data there too.
  private fun tick(id: Int) {
    if (id != session) return
    sendEvent("onTick")
    handler.postDelayed({ tick(id) }, TICK_MS)
  }

  private fun open(id: Int, broker: Broker) {
    if (id != session) return

    fun retry(error: Throwable?) {
      handler.post {
        if (id != session) return@post
        status(id, "error", describe(error))
        close()
        handler.postDelayed({ open(id, broker) }, RETRY_MS)
      }
    }

    try {
      val c = MqttAsyncClient(
        "tcp://${broker.host}:${broker.port}", "android-poc-" + UUID.randomUUID().toString().take(8), MemoryPersistence()
      )
      client = c
      c.setCallback(object : MqttCallback {
        override fun connectionLost(cause: Throwable?) = retry(cause)
        override fun deliveryComplete(token: IMqttDeliveryToken?) = Unit
        override fun messageArrived(topic: String, message: MqttMessage) {
          if (id != session) return
          sendEvent("onMessage", mapOf(
            "topic" to topic,
            "payload" to Base64.encodeToString(message.payload, Base64.NO_WRAP)
          ))
        }
      })
      val options = MqttConnectOptions().apply {
        isCleanSession = true
        connectionTimeout = 8
        keepAliveInterval = 30
        if (broker.username.isNotEmpty()) {
          userName = broker.username
          password = broker.password.toCharArray()
        }
      }
      c.connect(options, null, listener(::retry) {
        c.subscribe(broker.topic, 0, null, listener(::retry) { status(id, "connected", null) })
      })
    } catch (e: Exception) {
      retry(e)
    }
  }

  private fun listener(onError: (Throwable?) -> Unit, onOk: () -> Unit) = object : IMqttActionListener {
    override fun onSuccess(token: IMqttToken?) =
      try { onOk() } catch (e: Exception) { onError(e) }
    override fun onFailure(token: IMqttToken?, error: Throwable?) = onError(error)
  }

  private fun close() {
    val c = client ?: return
    client = null
    c.setCallback(null)
    try { c.disconnectForcibly(0, 200) } catch (e: Exception) { /* was not connected */ }
    try { c.close(true) } catch (e: Exception) { /* already closed */ }
  }

  private fun describe(e: Throwable?) = (e?.cause ?: e)?.let { it.message ?: it.javaClass.simpleName }

  private fun status(id: Int, state: String, message: String?) {
    if (id == session) sendEvent("onStatus", mapOf("state" to state, "message" to message))
  }

  private companion object {
    const val RETRY_MS = 3000L
    const val TICK_MS = 60_000L
  }
}

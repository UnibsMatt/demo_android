import { requireOptionalNativeModule } from 'expo';

// null in a browser, which cannot open plain MQTT connections.
export default requireOptionalNativeModule('MqttReader');

import { requireOptionalNativeModule } from 'expo';

// null in a browser.
export default requireOptionalNativeModule('StrongVibrator');

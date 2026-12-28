import { requireOptionalNativeModule } from 'expo';

// null in a browser, where there is no CPU data to read.
export default requireOptionalNativeModule('CpuMonitor');

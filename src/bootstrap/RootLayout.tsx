import { App } from './App';
import { connectQueriesToPhone } from './connect-queries';
import { createAppDependencies } from './create-app-dependencies';
import { createPlatformPorts } from './platform-ports';

// Created once, when the bundle loads: the language and its direction are settled before React
// draws anything.
connectQueriesToPhone();
const dependencies = createAppDependencies(createPlatformPorts());

export function RootLayout() {
  return <App dependencies={dependencies} />;
}

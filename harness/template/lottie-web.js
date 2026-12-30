// The web player of Lottie fetches its engine from a public server (cdn.jsdelivr.net) unless told otherwise.
// metro.config.js puts this file in its place on the web, so the engine is a file of the app itself.
import { setWasmUrl } from '@lottiefiles/dotlottie-react';
import engine from 'mobigen-lottie-engine';

setWasmUrl(typeof engine === 'string' ? engine : engine.uri);

export * from '@lottiefiles/dotlottie-react';

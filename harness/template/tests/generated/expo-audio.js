// Stands in for expo-audio in Jest: its native side is not there. Nothing is heard.
module.exports = { __esModule: true, createAudioPlayer: () => ({ play: () => {}, seekTo: async () => {} }) };

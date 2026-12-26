import { load } from './load.ts';

const { storeContract } = await load('store/conformance');
const { openMemoryStore } = await load('store/memory/index');
storeContract('memory', (o: object) => openMemoryStore({ ...o, folder: '' }));

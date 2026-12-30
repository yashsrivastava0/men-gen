/** Proof `contract_memory`: the store rules on the memory store (design 3.6). */
import { storeContract } from '../conformance';
import { openMemoryStore } from '../memory';

storeContract('memory', (options) => openMemoryStore({ ...options, folder: '' }));

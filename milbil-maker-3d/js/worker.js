// Shapes milbils away from the page, so it stays smooth while you choose.
import Module from '../vendor/manifold.js';
import { useManifold, makeMilbil } from './model.js';

const ready = Module().then(wasm => { wasm.setup(); useManifold(wasm); });

onmessage = async ({ data: { id, look, opts } }) => {
  try {
    await ready;
    postMessage({ id, made: makeMilbil(look, opts) });
  } catch (err) {
    postMessage({ id, error: String(err?.message || err) });
  }
};

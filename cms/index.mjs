import { WorkerEntrypoint } from 'cloudflare:workers';
import { fetchAdmin, fetchPublished } from './worker.mjs';

export default { fetch: fetchAdmin };

export class PublishedContent extends WorkerEntrypoint {
  fetch(request) {
    return fetchPublished(request, this.env);
  }
}

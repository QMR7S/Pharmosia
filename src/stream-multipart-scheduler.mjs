// Candidate-only scheduled dispatcher; no cron is provisioned in this change.
import {runNextMultipartIntegrity} from './stream-multipart-integrity.mjs';
export const INTEGRITY_CRON='*/5 * * * *';
export async function scheduledIntegrity(controller,env){
 if(controller?.cron!==INTEGRITY_CRON||env?.PREVIEW_MODE!=='true'||env.MULTIPART_SCHEDULER_ENABLED!=='true'||env.STREAM_MULTIPART_ENABLED!=='true'||env.MULTIPART_INTEGRITY_ENABLED!=='true'||env.MULTIPART_DISPATCH_ENABLED!=='true'||!env.DB||!env.VIDEO_QUARANTINE||!env.VIDEO_PRIVATE||env.VIDEO_QUARANTINE===env.VIDEO_PRIVATE||typeof env.MULTIPART_INTEGRITY?.fetch!=='function')return {status:'disabled'};
 // One job per invocation; SQL serial claim prevents overlap. No automatic retries.
 return runNextMultipartIntegrity(env);
}

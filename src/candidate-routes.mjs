// Candidate-only router. Never enables any resource or applies any migration.
// Must be used only after the Worker origin/auth checks. No Connect or Pay routes.
import {streamVideo} from './stream.mjs';
import {uploadQuarantine} from './stream-upload.mjs';
import {streamControl} from './stream-control.mjs';
import {streamPromotion} from './stream-promotion.mjs';
import {streamReconcile} from './stream-reconcile.mjs';
import {multipartUpload} from './stream-multipart-upload.mjs';
import {multipartOwner} from './stream-multipart-owner.mjs';
import {marketplaceRatings} from './marketplace-ratings.mjs';
const streamRoutes=new Map([
 ['/api/stream/video',streamVideo],
 ['/api/stream/upload',uploadQuarantine],
 ['/api/control/stream/approve',streamControl],
 ['/api/control/stream/revoke',streamControl],
 ['/api/control/stream/promote',streamPromotion],
 ['/api/control/stream/publish',streamPromotion],
 ['/api/control/stream/reconcile',streamReconcile],
 ['/api/studio/stream/status',streamReconcile]
]);
const multipartRoutes=new Map([
 ['/api/studio/multipart/reserve',multipartUpload],
 ['/api/studio/multipart/part',multipartUpload],
 ['/api/studio/multipart/complete',multipartUpload],
 ['/api/studio/multipart/status',multipartUpload],
 ['/api/studio/multipart/list',multipartUpload],
 ['/api/control/multipart/list',multipartOwner],
 ['/api/control/multipart/freeze',multipartOwner],
 ['/api/control/multipart/recover',multipartOwner],
 ['/api/control/multipart/verify',multipartOwner]
]);
const ratingRoutes=new Set([
 '/api/marketplace/ratings/summary','/api/marketplace/ratings/mine','/api/marketplace/ratings/history',
 '/api/marketplace/ratings/submit','/api/marketplace/ratings/withdraw',
 '/api/control/ratings/list','/api/control/ratings/decision','/api/control/ratings/withdraw'
]);
export function candidateHandler(path,env){
 if(env.PREVIEW_MODE!=='true'||env.CANDIDATE_ROUTES_ENABLED!=='true')return null;
 if(env.CANDIDATE_STREAM_ROUTES_ENABLED==='true'&&streamRoutes.has(path))return streamRoutes.get(path);
 if(env.CANDIDATE_MULTIPART_ROUTES_ENABLED==='true'&&env.CANDIDATE_STREAM_ROUTES_ENABLED==='true'&&multipartRoutes.has(path))return multipartRoutes.get(path);
 if(env.CANDIDATE_RATINGS_ROUTES_ENABLED==='true'&&ratingRoutes.has(path))return marketplaceRatings;
 return null;
}

// Reserve candidate namespaces even when disabled; never fall through to core handlers.
export function isCandidatePath(path){
 return ['/api/stream','/api/studio/stream','/api/control/stream','/api/studio/multipart','/api/control/multipart','/api/marketplace/ratings','/api/control/ratings'].some(prefix=>path===prefix||path.startsWith(prefix+'/'));
}

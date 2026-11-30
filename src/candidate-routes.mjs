// Candidate-only router. Never enables any resource or applies any migration.
// Must be used only after the Worker origin/auth checks. No Connect or Pay routes.
import {streamVideo} from './stream.mjs';
import {uploadQuarantine} from './stream-upload.mjs';
import {streamControl} from './stream-control.mjs';
import {streamPromotion} from './stream-promotion.mjs';
import {streamReconcile} from './stream-reconcile.mjs';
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
const ratingRoutes=new Set([
 '/api/marketplace/ratings/summary','/api/marketplace/ratings/mine','/api/marketplace/ratings/history',
 '/api/marketplace/ratings/submit','/api/marketplace/ratings/withdraw',
 '/api/control/ratings/list','/api/control/ratings/decision','/api/control/ratings/withdraw'
]);
export function candidateHandler(path,env){
 if(env.PREVIEW_MODE!=='true'||env.CANDIDATE_ROUTES_ENABLED!=='true')return null;
 if(env.CANDIDATE_STREAM_ROUTES_ENABLED==='true'&&streamRoutes.has(path))return streamRoutes.get(path);
 if(env.CANDIDATE_RATINGS_ROUTES_ENABLED==='true'&&ratingRoutes.has(path))return marketplaceRatings;
 return null;
}

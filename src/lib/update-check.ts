// A redundant update() while a new worker is installing or waiting can
// interfere with the normal close-and-reopen lifecycle. Do not force activation.
export function updateInProgress(registration:Pick<ServiceWorkerRegistration,'installing'|'waiting'>):'installing'|'waiting'|null {
 if(registration.waiting?.state==='installed')return 'waiting';
 if(registration.installing&&registration.installing.state!=='redundant')return 'installing';
 return null;
}

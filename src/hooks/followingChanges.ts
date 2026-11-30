// Tells the hooks in this page that tags, followings or tagged wishlist items changed, so they
// refetch. A module-level bus is enough: all of a page's hooks share one module instance.
import { createBus } from '../shared/bus';

const bus = createBus();
export const notifyFollowingChanged = bus.notify;
export const onFollowingChanged = bus.subscribe;

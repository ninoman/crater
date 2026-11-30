// Tells every stack hook on this page that a stack was edited, so they refetch. The profile's
// bulk bar and its sidebar are separate roots, each with its own list.
import { createBus } from '../shared/bus';

const bus = createBus();
export const notifyStacksEdited = bus.notify;
export const onStacksEdited = bus.subscribe;

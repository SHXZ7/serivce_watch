import source from '../../../../backend/data/service-usage.json';
import { createDashboard } from '../../../../backend/usage.mjs';

const dashboard = createDashboard(source);

export function GET(request) {
  const params = new URL(request.url).searchParams;
  try {
    return Response.json(dashboard(Object.fromEntries(params)));
  } catch (error) {
    if (error instanceof RangeError) {
      return Response.json({ error: error.message }, { status: 400 });
    }
    throw error;
  }
}

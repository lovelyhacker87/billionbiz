import { type NextRequest, NextResponse } from 'next/server';
import { loadStoreProject } from '../../../../lib/store-project-loader';

export async function GET(_req: NextRequest, context: { params: Promise<{ host: string }> }) {
  const { host } = await context.params;
  const project = await loadStoreProject({ host });
  if (!project) {
    return new NextResponse('User-agent: *\nDisallow: /\n', {
      headers: { 'Content-Type': 'text/plain' },
    });
  }

  const origin = host.includes('lvh.me') ? `http://${host}:3001` : `https://${project.primaryHost}`;
  const content = `User-agent: *\nAllow: /\nDisallow: /cart\nDisallow: /checkout\nDisallow: /account\nSitemap: ${origin}/sitemap.xml\n`;
  return new NextResponse(content, {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
}

import { type NextRequest, NextResponse } from 'next/server';
import { loadStoreProject } from '../../../../lib/store-project-loader';

export async function GET(_req: NextRequest, context: { params: Promise<{ host: string }> }) {
  const { host } = await context.params;
  const project = await loadStoreProject({ host });
  if (!project) {
    return new NextResponse('Not Found', { status: 404 });
  }

  const origin = host.includes('lvh.me') ? `http://${host}:3001` : `https://${project.primaryHost}`;
  const urls = [
    `${origin}/`,
    `${origin}/collections`,
    `${origin}/collections/all`,
    ...project.collections.map((c) => `${origin}/collections/${c.handle}`),
    ...project.products.map((p) => `${origin}/products/${p.handle}`),
    ...Object.keys(project.manifest.pages)
      .filter((k) => k !== 'home')
      .map((k) => `${origin}/pages/${k}`),
  ];

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((u) => `  <url><loc>${u}</loc></url>`).join('\n')}
</urlset>`;

  return new NextResponse(xml, {
    headers: { 'Content-Type': 'application/xml; charset=utf-8' },
  });
}

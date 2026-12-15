import type React from 'react';

export type PopoutWindowMode = 'map' | 'manvMap' | 'monitor' | 'fueski';

/**
 * Builds an absolute URL for a standalone browser window / 2nd-monitor popout.
 * Using an absolute URL enables both:
 *  1) Direct 1-click opening in a dedicated browser tab/window (via <a target="_blank">)
 *  2) Native drag-and-drop directly into another browser window, tab bar, or monitor.
 */
export function buildPopoutUrl(params: {
  mode: PopoutWindowMode;
  tenantId: string;
  practiceMode?: boolean;
  incidentId?: string;
}): string {
  const query = new URLSearchParams();
  query.set('popout', params.mode);
  query.set('tenant', params.tenantId);
  if (params.practiceMode) {
    query.set('practice', '1');
  }
  if (params.incidentId) {
    query.set('incident', params.incidentId);
  }

  if (typeof window === 'undefined') {
    return `?${query.toString()}`;
  }

  try {
    const url = new URL(window.location.href);
    url.search = query.toString();
    url.hash = '';
    return url.toString();
  } catch {
    return `?${query.toString()}`;
  }
}

/**
 * Sets standard URI drag payloads so dragging the anchor into another browser window,
 * tab strip, or desktop shortcut opens the standalone view directly.
 */
export function handlePopoutLinkDragStart(
  e: React.DragEvent<HTMLAnchorElement>,
  url: string,
  title: string
): void {
  try {
    e.dataTransfer.effectAllowed = 'copyLink';
    e.dataTransfer.setData('text/uri-list', url);
    e.dataTransfer.setData('text/plain', url);
    e.dataTransfer.setData('text/html', `<a href="${url}">${title}</a>`);
  } catch {
    // Ignore restricted drag environments
  }
}

/**
 * Extension Content Script
 * Scans page for HTML5 video elements and provides a lightweight "Open in Cine Media Player" action.
 * Complies with strict security rules: No DRM bypass, no script injection.
 */

import { DetectedVideoInfo } from '../../browser/types';

declare const chrome: any;
declare const browser: any;
const ext = typeof browser !== 'undefined' ? browser : chrome;

// Listen for message from popup or background to detect videos
if (typeof ext !== 'undefined' && ext.runtime && ext.runtime.onMessage) {
  ext.runtime.onMessage.addListener((message: any, _sender: any, sendResponse: (res?: any) => void) => {
    if (message?.type === 'DETECT_VIDEOS') {
      const videos = scanPageForVideos();
      sendResponse({ videos });
      if (videos.length > 1) {
        showVideoSelectionModal(videos);
      } else if (videos.length === 1) {
        openInPlayer(videos[0]);
      }
    }
    return true;
  });
}

/**
 * Scan DOM for legitimate HTML5 video elements
 */
function scanPageForVideos(): DetectedVideoInfo[] {
  const videoElements = Array.from(document.querySelectorAll('video'));
  const detected: DetectedVideoInfo[] = [];

  videoElements.forEach((video, index) => {
    // Determine video source URL
    let src = video.currentSrc || video.src;
    if (!src) {
      const sourceEl = video.querySelector('source');
      if (sourceEl) src = sourceEl.src;
    }

    // Skip blob URLs that are internal media source extensions or invalid empty sources
    if (!src || src.startsWith('blob:') || src.startsWith('data:')) {
      // If src is blob, standard direct cross-tab URL loading won't work across tabs, but if it has a direct src we can include it
      if (!src) return;
    }

    // Attempt to get meaningful label
    let title = video.getAttribute('title') || video.getAttribute('aria-label') || '';
    if (!title) {
      // Check nearest heading or page title
      const parentHeading = video.closest('section, article, div')?.querySelector('h1, h2, h3');
      title = parentHeading?.textContent?.trim() || `${document.title || 'Web Video'} (Stream ${index + 1})`;
    }

    // Check if video is likely an ad (e.g. tiny dimensions or aria-label ad)
    const isLikelyAd =
      (video.videoWidth > 0 && video.videoWidth < 200) ||
      (video.videoHeight > 0 && video.videoHeight < 150) ||
      /ad|sponsor|promo/i.test(video.className || '');

    detected.push({
      index: index + 1,
      src,
      title: title.slice(0, 80),
      duration: isFinite(video.duration) ? video.duration : undefined,
      videoWidth: video.videoWidth || undefined,
      videoHeight: video.videoHeight || undefined,
      isLikelyAd
    });
  });

  return detected;
}

/**
 * Open selected video in Cine Media Player
 */
function openInPlayer(video: DetectedVideoInfo) {
  if (typeof ext !== 'undefined' && ext.runtime && ext.runtime.sendMessage) {
    ext.runtime.sendMessage({
      type: 'OPEN_VIDEO_URL',
      payload: {
        videoUrl: video.src,
        title: video.title
      }
    });
  }
}

/**
 * Show a sleek non-intrusive floating modal if multiple videos exist on the page
 */
function showVideoSelectionModal(videos: DetectedVideoInfo[]) {
  // Remove existing modal if present
  const existing = document.getElementById('cine-video-picker-overlay');
  if (existing) existing.remove();

  const container = document.createElement('div');
  container.id = 'cine-video-picker-overlay';
  container.style.cssText = `
    position: fixed;
    top: 24px;
    right: 24px;
    z-index: 2147483647;
    background: #0f1117;
    border: 1px solid rgba(0, 240, 255, 0.4);
    box-shadow: 0 20px 40px rgba(0, 0, 0, 0.8), 0 0 20px rgba(0, 240, 255, 0.15);
    border-radius: 16px;
    padding: 16px 20px;
    width: 360px;
    max-width: 90vw;
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
    color: #ffffff;
    box-sizing: border-box;
    animation: cineFadeIn 0.2s ease-out;
  `;

  // Header Bar
  const header = document.createElement('div');
  header.style.cssText = 'display: flex; align-items: center; justify-content: space-between; margin-bottom: 12px;';

  const brandGroup = document.createElement('div');
  brandGroup.style.cssText = 'display: flex; align-items: center; gap: 8px;';

  const brandTitle = document.createElement('span');
  brandTitle.style.cssText = 'font-size: 14px; font-weight: 700; color: #00F0FF;';
  brandTitle.textContent = 'CINE MEDIA';

  const badge = document.createElement('span');
  badge.style.cssText = 'font-size: 11px; background: rgba(0, 240, 255, 0.2); color: #00F0FF; padding: 2px 6px; border-radius: 4px; font-weight: bold;';
  badge.textContent = `${videos.length} Videos`;

  brandGroup.appendChild(brandTitle);
  brandGroup.appendChild(badge);

  const closeBtn = document.createElement('button');
  closeBtn.id = 'cine-modal-close';
  closeBtn.setAttribute('aria-label', 'Close');
  closeBtn.style.cssText = 'background: none; border: none; color: #94a3b8; font-size: 18px; cursor: pointer; padding: 0 4px; line-height: 1;';
  closeBtn.textContent = '×';
  closeBtn.addEventListener('click', () => {
    container.remove();
  });

  header.appendChild(brandGroup);
  header.appendChild(closeBtn);
  container.appendChild(header);

  // Subtitle / Prompt
  const prompt = document.createElement('div');
  prompt.style.cssText = 'font-size: 12px; color: #94a3b8; margin-bottom: 8px;';
  prompt.textContent = 'Select a video to open in Cine Media Player:';
  container.appendChild(prompt);

  // Video Options List Container
  const listContainer = document.createElement('div');
  listContainer.style.cssText = 'max-height: 260px; overflow-y: auto; display: flex; flex-direction: column; gap: 8px;';

  // Filter out probable ads to top non-ads
  const sortedVideos = [...videos].sort((a, b) => (a.isLikelyAd ? 1 : 0) - (b.isLikelyAd ? 1 : 0));

  for (const v of sortedVideos) {
    const item = document.createElement('div');
    item.className = 'cine-video-option';
    item.style.cssText = `
      padding: 10px 12px;
      background: ${v.isLikelyAd ? 'rgba(255, 255, 255, 0.03)' : 'rgba(0, 240, 255, 0.06)'};
      border: 1px solid ${v.isLikelyAd ? 'rgba(255, 255, 255, 0.08)' : 'rgba(0, 240, 255, 0.2)'};
      border-radius: 10px;
      cursor: pointer;
      transition: all 0.15s ease;
    `;

    // Title Row
    const titleRow = document.createElement('div');
    titleRow.style.cssText = `font-weight: 600; font-size: 13px; color: ${v.isLikelyAd ? '#94a3b8' : '#ffffff'}; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; display: flex; align-items: center; gap: 4px;`;

    const titleText = document.createElement('span');
    titleText.style.cssText = 'overflow: hidden; text-overflow: ellipsis; white-space: nowrap;';
    titleText.textContent = `${v.index}. ${v.title || 'HTML5 Video Stream'}`;
    titleRow.appendChild(titleText);

    if (v.isLikelyAd) {
      const adBadge = document.createElement('span');
      adBadge.style.cssText = 'font-size: 10px; color: #f59e0b; margin-left: 4px; flex-shrink: 0;';
      adBadge.textContent = '[Ad/Preview]';
      titleRow.appendChild(adBadge);
    }
    item.appendChild(titleRow);

    // Meta details row
    const metaRow = document.createElement('div');
    metaRow.style.cssText = 'font-size: 11px; color: #00F0FF; margin-top: 4px; opacity: 0.8; font-family: monospace;';
    const dimText = v.videoWidth && v.videoHeight ? `${v.videoWidth}x${v.videoHeight}` : 'HTML5 Video';
    const durText = v.duration ? ` • ${Math.floor(v.duration)}s` : '';
    metaRow.textContent = `${dimText}${durText}`;
    item.appendChild(metaRow);

    // Hover styling
    item.addEventListener('mouseenter', () => {
      item.style.background = 'rgba(0, 240, 255, 0.15)';
      item.style.borderColor = '#00F0FF';
    });
    item.addEventListener('mouseleave', () => {
      item.style.background = v.isLikelyAd ? 'rgba(255, 255, 255, 0.03)' : 'rgba(0, 240, 255, 0.06)';
      item.style.borderColor = v.isLikelyAd ? 'rgba(255, 255, 255, 0.08)' : 'rgba(0, 240, 255, 0.2)';
    });

    // Click handler to open in player
    item.addEventListener('click', () => {
      openInPlayer(v);
      container.remove();
    });

    listContainer.appendChild(item);
  }

  container.appendChild(listContainer);
  document.body.appendChild(container);
}

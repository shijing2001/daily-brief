(() => {
  'use strict';

  const app = document.getElementById('app');
  const previewBanner = document.getElementById('preview-banner');
  const lightbox = document.getElementById('lightbox');
  const lightboxImage = document.getElementById('lightbox-image');
  const refreshButton = document.getElementById('refresh-button');
  const refreshStatus = document.getElementById('refresh-status');

  const WEEKDAYS = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'];
  const STATUS_LABELS = {
    active: '正在做',
    paused: '暂时停一停',
    done: '做完了',
  };
  const TEXT_SIZE_STORAGE_KEY = 'today-text-size';
  const TEXT_SIZES = ['standard', 'large', 'xlarge'];
  const textSizeButtons = [...document.querySelectorAll('[data-text-size-option]')];

  function readTextSize() {
    try {
      const saved = localStorage.getItem(TEXT_SIZE_STORAGE_KEY);
      if (TEXT_SIZES.includes(saved)) return saved;
    } catch (error) {}
    const current = document.documentElement.dataset.textSize;
    return TEXT_SIZES.includes(current) ? current : 'large';
  }

  function applyTextSize(size, persist) {
    const next = TEXT_SIZES.includes(size) ? size : 'large';
    document.documentElement.dataset.textSize = next;
    for (const button of textSizeButtons) {
      button.setAttribute('aria-pressed', String(button.dataset.textSizeOption === next));
    }
    if (persist) {
      try {
        localStorage.setItem(TEXT_SIZE_STORAGE_KEY, next);
      } catch (error) {}
    }
  }

  for (const button of textSizeButtons) {
    button.addEventListener('click', () => {
      applyTextSize(button.dataset.textSizeOption, true);
    });
  }
  applyTextSize(readTextSize(), false);

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = String(text);
    return node;
  }

  function parseDate(iso) {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso));
    if (!match) return null;
    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);
    const date = new Date(year, month - 1, day);
    if (
      date.getFullYear() !== year ||
      date.getMonth() !== month - 1 ||
      date.getDate() !== day
    ) {
      return null;
    }
    return { year, month, day, weekday: date.getDay() };
  }

  function formatDate(iso, withWeekday) {
    const parts = parseDate(iso);
    if (!parts) return String(iso);
    const now = new Date();
    const year = parts.year === now.getFullYear() ? '' : `${parts.year} 年 `;
    const date = `${parts.month} 月 ${parts.day} 日`;
    const weekday = withWeekday ? ` ${WEEKDAYS[parts.weekday]}` : '';
    return `${year}${date}${weekday}`;
  }

  function normalizeEntries(raw) {
    if (!Array.isArray(raw)) return [];
    const byDate = new Map();
    for (const item of raw) {
      if (!item || typeof item !== 'object') continue;
      const date = typeof item.date === 'string' ? item.date.trim() : '';
      const summary = typeof item.summary === 'string' ? item.summary.trim() : '';
      if (!parseDate(date) || !summary) continue;
      byDate.set(date, {
        date,
        summary,
        detail: typeof item.detail === 'string' ? item.detail.trim() : '',
        next: typeof item.next === 'string' ? item.next.trim() : '',
        projects: Array.isArray(item.projects)
          ? item.projects.filter((id) => typeof id === 'string' && id.trim()).map((id) => id.trim())
          : [],
        images: Array.isArray(item.images)
          ? item.images
              .filter((image) => image && typeof image.src === 'string' && image.src.trim())
              .map((image) => ({
                src: image.src.trim(),
                alt: typeof image.alt === 'string' ? image.alt.trim() : '',
              }))
          : [],
      });
    }
    return [...byDate.values()].sort((a, b) => b.date.localeCompare(a.date));
  }

  function normalizeProjects(raw) {
    if (!Array.isArray(raw)) return [];
    const seen = new Set();
    const list = [];
    for (const item of raw) {
      if (!item || typeof item !== 'object') continue;
      const id = typeof item.id === 'string' ? item.id.trim() : '';
      const title = typeof item.title === 'string' ? item.title.trim() : '';
      if (!id || !title || seen.has(id)) continue;
      seen.add(id);
      list.push({
        id,
        title,
        description: typeof item.description === 'string' ? item.description.trim() : '',
        status: typeof item.status === 'string' ? item.status.trim() : '',
      });
    }
    return list;
  }

  function clearChildren(node) {
    while (node.firstChild) node.removeChild(node.firstChild);
  }

  function appendParagraphs(parent, text) {
    const parts = String(text)
      .split(/\n+/)
      .map((part) => part.trim())
      .filter(Boolean);
    for (const part of parts) {
      parent.append(el('p', null, part));
    }
  }

  function openLightbox(src, alt) {
    if (typeof lightbox.showModal !== 'function') {
      window.open(src, '_blank', 'noopener');
      return;
    }
    lightboxImage.src = src;
    lightboxImage.alt = alt || '';
    if (!lightbox.open) lightbox.showModal();
  }

  function renderImages(images) {
    if (!images.length) return null;
    const wrap = el('div', 'entry-images');
    for (const image of images) {
      const figure = document.createElement('figure');
      const button = el('button', 'image-button');
      button.type = 'button';
      button.setAttribute('aria-label', `查看大图：${image.alt || '生活记录图片'}`);
      const img = document.createElement('img');
      img.src = image.src;
      img.alt = image.alt;
      img.loading = 'lazy';
      img.decoding = 'async';
      img.addEventListener('load', () => {
        if (img.naturalWidth && img.naturalHeight) {
          img.width = img.naturalWidth;
          img.height = img.naturalHeight;
        }
      });
      button.append(img);
      button.addEventListener('click', () => openLightbox(image.src, image.alt));
      figure.append(button);
      if (image.alt) figure.append(el('figcaption', null, image.alt));
      wrap.append(figure);
    }
    return wrap;
  }

  function renderTags(entry, projectMap) {
    const ids = entry.projects.filter((id) => projectMap.has(id));
    if (!ids.length) return null;
    const wrap = el('div', 'tags');
    for (const id of ids) {
      const project = projectMap.get(id);
      const button = el('button', 'tag', project.title);
      button.type = 'button';
      button.setAttribute('aria-label', `查看「${project.title}」`);
      button.addEventListener('click', () => {
        const target = [...app.querySelectorAll('details[data-project-id]')].find(
          (node) => node.dataset.projectId === id
        );
        if (!target) return;
        target.open = true;
        target.scrollIntoView({ behavior: 'smooth', block: 'center' });
      });
      wrap.append(button);
    }
    return wrap;
  }

  function renderEntryExtras(parent, entry, projectMap) {
    if (entry.detail) {
      const detail = el('div', 'entry-detail');
      appendParagraphs(detail, entry.detail);
      parent.append(detail);
    }
    if (entry.next) {
      const next = el('div', 'entry-next');
      next.append(el('span', 'entry-next-label', '接下来的打算'));
      next.append(el('span', null, entry.next));
      parent.append(next);
    }
    const images = renderImages(entry.images);
    if (images) parent.append(images);
    const tags = renderTags(entry, projectMap);
    if (tags) parent.append(tags);
  }

  function renderLatest(entry, projectMap) {
    const article = el('article', 'card latest');
    article.append(el('p', 'eyebrow', '最近一条'));
    const time = el('time', 'latest-date', formatDate(entry.date, true));
    time.dateTime = entry.date;
    article.append(time);
    article.append(el('p', 'latest-summary', entry.summary));
    renderEntryExtras(article, entry, projectMap);
    return article;
  }

  function renderProjects(projects) {
    if (!projects.length) return null;
    const section = el('section', 'section');
    section.id = 'projects';
    section.append(el('h2', 'section-title', '最近在忙'));
    const list = el('div', 'projects');
    for (const project of projects) {
      const details = document.createElement('details');
      details.className = 'project';
      details.dataset.projectId = project.id;
      const summary = document.createElement('summary');
      summary.append(el('span', 'project-title', project.title));
      const statusLabel = STATUS_LABELS[project.status] || project.status;
      if (statusLabel) summary.append(el('span', 'project-status', statusLabel));
      details.append(summary);
      if (project.description) {
        const body = el('div', 'project-body');
        appendParagraphs(body, project.description);
        details.append(body);
      }
      list.append(details);
    }
    section.append(list);
    return section;
  }

  function renderArchive(entries, projectMap) {
    if (entries.length <= 1) return null;
    const section = el('section', 'section');
    section.append(el('h2', 'section-title', '前几天'));
    const list = el('div', 'entries');
    const older = entries.slice(1);
    let shown = 0;
    for (const entry of older) {
      const hasExtra = Boolean(
        entry.detail ||
          entry.next ||
          entry.images.length ||
          entry.projects.some((id) => projectMap.has(id))
      );
      if (hasExtra) {
        const details = document.createElement('details');
        details.className = 'entry';
        const summary = document.createElement('summary');
        const time = el('time', 'entry-date', formatDate(entry.date, false));
        time.dateTime = entry.date;
        summary.append(time);
        summary.append(el('span', 'entry-summary', entry.summary));
        details.append(summary);
        const body = el('div', 'entry-body');
        renderEntryExtras(body, entry, projectMap);
        details.append(body);
        list.append(details);
      } else {
        const article = el('article', 'entry entry-static');
        const time = el('time', 'entry-date', formatDate(entry.date, false));
        time.dateTime = entry.date;
        article.append(time);
        article.append(el('span', 'entry-summary', entry.summary));
        list.append(article);
      }
      shown += 1;
      if (shown >= 7) break;
    }
    const hidden = older.slice(shown);
    let hiddenNodes = [];
    if (hidden.length) {
      const fragment = document.createDocumentFragment();
      for (const entry of hidden) {
        const hasExtra = Boolean(
          entry.detail ||
            entry.next ||
            entry.images.length ||
            entry.projects.some((id) => projectMap.has(id))
        );
        let node;
        if (hasExtra) {
          const details = document.createElement('details');
          details.className = 'entry';
          details.hidden = true;
          const summary = document.createElement('summary');
          const time = el('time', 'entry-date', formatDate(entry.date, false));
          time.dateTime = entry.date;
          summary.append(time);
          summary.append(el('span', 'entry-summary', entry.summary));
          details.append(summary);
          const body = el('div', 'entry-body');
          renderEntryExtras(body, entry, projectMap);
          details.append(body);
          node = details;
        } else {
          const article = el('article', 'entry entry-static');
          article.hidden = true;
          const time = el('time', 'entry-date', formatDate(entry.date, false));
          time.dateTime = entry.date;
          article.append(time);
          article.append(el('span', 'entry-summary', entry.summary));
          node = article;
        }
        hiddenNodes.push(node);
        fragment.append(node);
      }
      list.append(fragment);
    }
    section.append(list);
    if (hidden.length) {
      const button = el('button', 'show-more', '看看更早的');
      button.type = 'button';
      button.addEventListener('click', () => {
        for (const node of hiddenNodes) node.hidden = false;
        button.remove();
      });
      section.append(button);
    }
    return section;
  }

  function render(entriesData, projectsData) {
    const entries = normalizeEntries(entriesData.entries);
    const projects = normalizeProjects(projectsData.projects);
    const projectMap = new Map(projects.map((project) => [project.id, project]));
    if (entriesData.preview === true) previewBanner.hidden = false;

    clearChildren(app);
    if (!entries.length) {
      app.append(el('p', 'empty', '还没有记录。'));
    } else {
      app.append(renderLatest(entries[0], projectMap));
    }
    const projectSection = renderProjects(projects);
    if (projectSection) app.append(projectSection);
    const archive = renderArchive(entries, projectMap);
    if (archive) app.append(archive);
  }

  async function fetchJson(path) {
    const url = new URL(path, window.location.href);
    url.searchParams.set('v', String(Date.now()));
    const response = await fetch(url, { cache: 'no-store' });
    if (!response.ok) throw new Error(`${path} 读取失败（${response.status}）`);
    return response.json();
  }

  function renderError(error) {
    console.error(error);
    clearChildren(app);
    const message =
      window.location.protocol === 'file:'
        ? '请不要直接双击 HTML 文件打开；本地预览请用本地服务器，例如在仓库目录运行 python3 -m http.server 8080，再打开 /today/。'
        : '记录暂时打不开，请稍后再试。';
    app.append(el('p', 'error', message));
  }

  let refreshing = false;
  let statusTimer = null;

  function setRefreshStatus(text, tone) {
    if (!refreshStatus) return;
    refreshStatus.textContent = text || '';
    refreshStatus.dataset.tone = tone || '';
    if (statusTimer) {
      clearTimeout(statusTimer);
      statusTimer = null;
    }
    if (text) {
      statusTimer = setTimeout(() => {
        refreshStatus.textContent = '';
        refreshStatus.dataset.tone = '';
      }, 2500);
    }
  }

  async function loadPage(options = {}) {
    if (refreshing) return;
    refreshing = true;
    if (refreshButton) {
      refreshButton.disabled = true;
      refreshButton.setAttribute('aria-busy', 'true');
    }
    if (options.feedback) setRefreshStatus('正在刷新……', 'busy');
    try {
      const [entriesData, projectsData] = await Promise.all([
        fetchJson('./data/entries.json'),
        fetchJson('./data/projects.json'),
      ]);
      render(entriesData, projectsData);
      if (options.feedback) setRefreshStatus('已更新', 'ok');
    } catch (error) {
      if (options.initial) {
        renderError(error);
      } else {
        console.error(error);
        if (options.feedback) setRefreshStatus('刷新失败，稍后再试', 'error');
      }
    } finally {
      refreshing = false;
      if (refreshButton) {
        refreshButton.disabled = false;
        refreshButton.removeAttribute('aria-busy');
      }
    }
  }

  if (lightbox) {
    const closeButton = lightbox.querySelector('.lightbox-close');
    if (closeButton) closeButton.addEventListener('click', () => lightbox.close());
    lightbox.addEventListener('click', (event) => {
      if (event.target === lightbox) lightbox.close();
    });
  }

  if (refreshButton) {
    refreshButton.addEventListener('click', () => loadPage({ feedback: true }));
  }

  window.todayRefreshPage = () => loadPage({});

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') loadPage({});
  });

  window.addEventListener('pageshow', (event) => {
    if (event.persisted) loadPage({});
  });

  loadPage({ initial: true });

  if ('serviceWorker' in navigator && window.isSecureContext) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch((error) => {
        console.warn('Service worker registration failed:', error);
      });
    });
  }
})();

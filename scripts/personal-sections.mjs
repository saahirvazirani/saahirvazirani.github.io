import { readFile } from 'node:fs/promises';
const root = new URL('../', import.meta.url);
const read = name => readFile(new URL(name, root), 'utf8');
const escape = value => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const filters = (label, values) => `<div class="shelf-filters" role="group" aria-label="${label}" hidden>${values.map((value, i) => `<button type="button" data-filter="${escape(value)}" aria-pressed="${i === 0}">${escape(value)}</button>`).join('')}</div>`;

export async function personalSections() {
  const countries = JSON.parse(await read('content/travel.json'));
  const media = JSON.parse(await read('content/media.json'));
  const paths = await read('content/world-paths.html');
  const travel = `
    <div class="section-heading personal-heading"><div><p class="shelf-eyebrow">Away from the desk</p><h2 id="travel-heading">A few places I’ve been.</h2></div><span class="section-tally">${countries.length} countries</span></div>
    <p class="section-note">A growing collection of places, from home to the other side of the world.</p>
    ${filters('Filter places by region', ['All', 'Europe', 'Asia', 'Americas', 'Caribbean'])}
    <div class="atlas">
      <svg class="travel-map" viewBox="-180 -84 360 168" aria-hidden="true" focusable="false">
        <g class="map-land">${paths}</g>
        <g class="map-pins">${countries.map(c=>`<g data-pin="${c.code}" data-region="${c.region}"><circle class="pin-halo" cx="${c.longitude}" cy="${-c.latitude}" r="4.3"/><circle cx="${c.longitude}" cy="${-c.latitude}" r="1.25"/></g>`).join('')}</g>
      </svg>
      <p class="atlas-caption"><span class="travel-status" role="status">${countries.length} countries, one growing collection.</span><span>Country markers, not individual stops.</span></p>
    </div>
    <div class="place-list">${countries.sort((a,b)=>a.name.localeCompare(b.name)).map(c=>`<div class="place" data-region="${c.region}" data-code="${c.code}"><span class="place-name"><span aria-hidden="true">${c.flag}</span> ${escape(c.name)}</span><span class="place-region">${c.region}</span></div>`).join('')}</div>
    <p class="section-note map-credit">Map boundaries from <a href="https://www.naturalearthdata.com/">Natural Earth</a>.</p>`;
  const shelf = `
    <div class="section-heading personal-heading"><div><p class="shelf-eyebrow">Off the clock</p><h2 id="media-heading">My media shelf.</h2></div><span class="section-tally">${media.length} things &amp; counting</span></div>
    <p class="section-note">Books I’ve read, things I’m reading, and the shows and voices in the mix.</p>
    <div class="shelf-tools" hidden><label class="shelf-search">Find something<input type="search" name="media-search" placeholder="A title, creator, or topic…" autocomplete="off"></label><button class="shelf-shuffle" type="button">Pick something</button></div>
    ${filters('Filter media by format', ['All', 'Books', 'Essays & stories', 'Podcasts & newsletters', 'Shows'])}
    <div class="shelf-state-filter" hidden><label>Status <select name="media-status"><option value="">Any status</option>${['Reading','Read','Up next','Following','On my list'].map(s=>`<option>${s}</option>`).join('')}</select></label><p class="media-count" role="status">${media.length} items</p><button class="shelf-clear" type="button" hidden>Reset filters</button></div>
    <p class="shelf-empty" hidden>No matches. Try another title or reset the filters.</p>
    <div class="media-list">${media.map(i=>`<details class="media-item" id="${i.id}" data-kind="${escape(i.kind)}" data-status="${i.status}">
      <summary><span class="book-tab" aria-hidden="true"></span><span class="media-title">${escape(i.title)}${i.creator ? `<small>${escape(i.creator)}</small>` : ''}</span><span class="media-state">${i.status}</span></summary>
      <div class="media-detail"><p class="media-format">${escape(i.kind)} · ${i.status}</p>${i.note ? `<p>${escape(i.note)}</p>` : ''}${i.url ? `<a href="${escape(i.url)}" class="media-source">Visit source</a> · ` : ''}<a href="#${i.id}" class="media-permalink">Link to this item</a></div>
    </details>`).join('')}</div>`;
  return { 'travel-content': travel, 'media-content': shelf };
}

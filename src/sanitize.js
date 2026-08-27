import { load } from "cheerio";

const dangerousTags = "script, style, iframe, object, embed, template, canvas, svg, video, audio, source, track";
const unwrapTags = "picture, noscript, font, center";
const allowedTags = new Set([
  "html", "head", "body", "title", "meta", "main", "article", "section", "nav", "aside", "header", "footer",
  "h1", "h2", "h3", "h4", "h5", "h6", "p", "div", "span", "a", "ul", "ol", "li", "dl", "dt", "dd",
  "blockquote", "pre", "code", "table", "caption", "thead", "tbody", "tfoot", "tr", "th", "td", "form", "fieldset",
  "legend", "label", "input", "select", "option", "optgroup", "textarea", "button", "details", "summary", "address", "time",
  "abbr", "strong", "em", "b", "i", "u", "s", "small", "sup", "sub", "br", "hr",
]);
const globalAttributes = new Set(["lang", "dir", "title", "role", "aria-label", "aria-labelledby", "aria-describedby", "aria-live"]);
const perTagAttributes = {
  a: new Set(["href", "hreflang"]),
  form: new Set(["action", "method", "enctype", "accept-charset", "name"]),
  label: new Set(["for"]),
  input: new Set(["type", "name", "value", "placeholder", "required", "disabled", "readonly", "checked", "min", "max", "step", "minlength", "maxlength", "pattern", "autocomplete", "inputmode", "multiple", "accept", "id"]),
  select: new Set(["name", "required", "disabled", "multiple", "id"]),
  option: new Set(["value", "selected", "disabled"]),
  optgroup: new Set(["label", "disabled"]),
  textarea: new Set(["name", "placeholder", "required", "disabled", "readonly", "minlength", "maxlength", "rows", "cols", "id"]),
  button: new Set(["type", "name", "value", "disabled"]),
  th: new Set(["scope", "colspan", "rowspan", "headers"]),
  td: new Set(["colspan", "rowspan", "headers"]),
  time: new Set(["datetime"]),
  abbr: new Set(["title"]),
};

function safeUrl(raw, baseUrl, { allowFragment = true, allowContact = false } = {}) {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (allowFragment && trimmed.startsWith("#")) return trimmed;
  if (allowContact && /^(mailto|tel):/i.test(trimmed)) return trimmed;
  try {
    const url = new URL(trimmed, baseUrl);
    return ["http:", "https:"].includes(url.protocol) ? url.href : null;
  } catch {
    return null;
  }
}

function cleanAttributes($, element, baseUrl) {
  const tag = element.tagName.toLowerCase();
  const allowed = perTagAttributes[tag] ?? new Set();
  const isImageNote = tag === "span" && $(element).attr("class") === "lp-image-note";
  for (const name of Object.keys(element.attribs ?? {})) {
    if (!globalAttributes.has(name) && !allowed.has(name)) $(element).removeAttr(name);
  }
  if (isImageNote) $(element).attr("class", "lp-image-note");

  if (tag === "a") {
    const href = safeUrl($(element).attr("href"), baseUrl, { allowFragment: true, allowContact: true });
    if (href) {
      $(element).attr("href", href);
      if (/^https?:/i.test(href)) $(element).attr({ target: "_blank", rel: "noopener noreferrer" });
    } else {
      $(element).removeAttr("href");
    }
  }

  if (tag === "form") {
    const action = safeUrl($(element).attr("action") || baseUrl.href, baseUrl, { allowFragment: false });
    if (action) $(element).attr("action", action);
    else $(element).removeAttr("action");
    const method = ($(element).attr("method") ?? "get").toLowerCase();
    $(element).attr("method", method === "post" ? "post" : "get");
    $(element).attr("target", "_blank");
  }

  if (tag === "input") {
    const type = ($(element).attr("type") ?? "text").toLowerCase();
    if (type === "image") {
      $(element).replaceWith('<button type="submit">제출</button>');
    }
  }
}

function offlineStyles() {
  return `
    :root{color-scheme:light;--ink:#17201b;--muted:#56625b;--paper:#fffdf7;--line:#d9ddd8;--accent:#155b42;font:18px/1.7 system-ui,-apple-system,"Noto Sans KR",sans-serif}
    *{box-sizing:border-box}body{max-width:76ch;margin:0 auto;padding:1rem 1.2rem 5rem;color:var(--ink);background:var(--paper)}
    .lp-banner{margin:0 -1.2rem 2rem;padding:1rem 1.2rem;border-bottom:1px solid var(--line);background:#f0f5ef;font-size:.85rem}.lp-banner strong{color:var(--accent)}
    a{color:#075e48;text-decoration-thickness:.08em;text-underline-offset:.18em}img,video,audio,iframe,svg,canvas{display:none!important}
    h1,h2,h3{line-height:1.25;letter-spacing:-.02em}h1{font-size:2.2rem}h2{margin-top:2.5rem}p,li{max-width:70ch}
    table{display:block;max-width:100%;overflow:auto;border-collapse:collapse}th,td{padding:.55rem;border:1px solid var(--line);text-align:left}
    form{margin:1.5rem 0;padding:1rem;border:1px solid var(--line);border-radius:.5rem;background:white}label{display:block;margin:.6rem 0 .25rem;font-weight:700}
    input,select,textarea,button{max-width:100%;padding:.65rem;border:1px solid #8d9891;border-radius:.3rem;background:white;color:inherit;font:inherit}button,input[type=submit]{color:white;background:var(--accent);cursor:pointer}
    :focus-visible{outline:3px solid #f0b429;outline-offset:2px}.lp-image-note{display:block;padding:.5rem;border-left:3px solid var(--line);color:var(--muted);font-size:.85rem}
    @media(max-width:520px){:root{font-size:16px}body{padding-inline:.9rem}.lp-banner{margin-inline:-.9rem;padding-inline:.9rem}h1{font-size:1.75rem}}
    @media print{.lp-banner{display:none}body{max-width:none}}
  `.replace(/\s+/g, " ").trim();
}

export function createLiteDocument(html, sourceUrl) {
  const baseUrl = sourceUrl instanceof URL ? sourceUrl : new URL(sourceUrl);
  const $ = load(html);
  const originalTitle = $("title").first().text().trim() || baseUrl.hostname;

  $("img").each((_index, image) => {
    const alt = $(image).attr("alt")?.trim();
    if (alt) $(image).replaceWith(`<span class="lp-image-note">이미지 설명: ${$("<span>").text(alt).html()}</span>`);
    else $(image).remove();
  });
  $(dangerousTags).remove();
  $(unwrapTags).each((_index, element) => $(element).replaceWith($(element).contents()));
  $("link").remove();

  $("*").each((_index, element) => {
    const tag = element.tagName?.toLowerCase();
    if (!tag) return;
    if (!allowedTags.has(tag)) {
      $(element).replaceWith($(element).contents());
      return;
    }
    cleanAttributes($, element, baseUrl);
  });

  $("meta").remove();
  $("head").prepend('<meta name="viewport" content="width=device-width, initial-scale=1">');
  $("head").prepend('<meta charset="utf-8">');
  $("head").append(`<style>${offlineStyles()}</style>`);
  $("title").text(`${originalTitle} — LitePublic`);
  $("html").attr("lang", $("html").attr("lang") || "ko");

  if ($("main, [role=main]").length === 0) {
    const bodyChildren = $("body").children().toArray();
    $("body").append($("<main></main>").append(bodyChildren));
  }

  $("body").prepend(`
    <aside class="lp-banner" role="note">
      <strong>LitePublic 경량본</strong> · 원본의 스크립트와 외부 리소스를 제거했습니다.
      <a href="${baseUrl.href}" target="_blank" rel="noopener noreferrer">원본 페이지 열기</a>
    </aside>
  `);

  return `<!doctype html>\n${$.html()}`;
}

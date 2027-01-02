/* 운동 루틴 PWA service worker — 자동 업데이트용.
   배포할 때 VERSION 과 index.html 의 app-build 를 같은 값으로 같이 올린다.
   - install: 새 워커가 기다리지 않고 바로 활성화된다(skipWaiting).
   - activate: 옛 캐시를 전부 지우고 clients.claim 으로 열린 앱을 넘겨받는다.
   - fetch: HTML 은 network-first(no-store)로 항상 새 파일을 받고,
     오프라인일 때만 캐시로 연다. 다른 같은 출처 파일도 network-first.
   - 다른 출처(Supabase 등) 요청은 건드리지 않는다.
   루트 sw.js(GitHub Pages)와 assets/sw.js(라이브러리) 양쪽에서 동작한다. */
var VERSION = "2027-01-02-auto-update";
var CACHE = "undong-rutin-" + VERSION;
var BASE = new URL(
  /\/assets\/sw\.js$/.test(self.location.pathname) ? "../" : "./",
  self.location.href
);

self.addEventListener("install", function (event) {
  event.waitUntil(
    caches
      .open(CACHE)
      .then(function (cache) {
        /* 오프라인에서도 열리게 앱 HTML 하나만 미리 받아 둔다.
           cache:"reload" 로 HTTP 캐시를 건너뛴다. 실패해도 설치는 진행. */
        return cache
          .add(new Request(BASE.href, { cache: "reload" }))
          .catch(function () {});
      })
      .catch(function () {})
      .then(function () {
        return self.skipWaiting();
      })
  );
});

self.addEventListener("activate", function (event) {
  event.waitUntil(
    caches
      .keys()
      .then(function (keys) {
        return Promise.all(
          keys.map(function (key) {
            return key === CACHE ? null : caches.delete(key);
          })
        );
      })
      .then(function () {
        return self.clients.claim();
      })
  );
});

self.addEventListener("message", function (event) {
  if (event.data && event.data.type === "SKIP_WAITING") {
    self.skipWaiting();
  }
});

function putInCache(req, res) {
  if (!res || res.status !== 200) return;
  var copy = res.clone();
  caches
    .open(CACHE)
    .then(function (cache) {
      return cache.put(req, copy);
    })
    .catch(function () {});
}

self.addEventListener("fetch", function (event) {
  var req = event.request;
  if (req.method !== "GET") return;
  var url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  /* 버전 확인 요청은 캐시에 넣지 않고 네트워크로 바로 보낸다. */
  if (url.search.indexOf("__check=") !== -1) {
    event.respondWith(fetch(req, { cache: "no-store" }));
    return;
  }

  var isHtml =
    req.mode === "navigate" || /\.html$/.test(url.pathname) || url.pathname === BASE.pathname;
  event.respondWith(
    fetch(req, { cache: isHtml ? "no-store" : "no-cache" })
      .then(function (res) {
        if (res && res.ok) {
          putInCache(req, res);
          return res;
        }
        return caches.match(req, { ignoreSearch: true }).then(function (cached) {
          return cached || res;
        });
      })
      .catch(function () {
        return caches.match(req, { ignoreSearch: true }).then(function (cached) {
          if (cached) return cached;
          if (isHtml) return caches.match(BASE.href, { ignoreSearch: true });
          throw new Error("offline and not cached");
        });
      })
  );
});

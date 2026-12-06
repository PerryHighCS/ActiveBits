(function () {
	'use strict';

	//#region js/utils/util.ts
	var e$1 = (e, t) => {
		for (let n in t) e[n] = t[n];
		return e;
	}, t$1 = (e, t) => Array.from(e.querySelectorAll(t)), n$1 = (e, t, n) => {
		n ? e.classList.add(t) : e.classList.remove(t);
	}, r$1 = (e) => {
		if (typeof e == "string") {
			if (e === "null") return null;
			if (e === "true") return true;
			if (e === "false") return false;
			if (e.match(/^-?[\d\.]+$/)) return parseFloat(e);
		}
		return e;
	}, i$1 = (e, t) => {
		e.style.transform = t;
	}, a$1 = (e, t) => {
		let n = e.matches || e.matchesSelector || e.msMatchesSelector;
		return !!(n && n.call(e, t));
	}, o$1 = (e, t) => {
		if (e && typeof e.closest == "function") return e.closest(t);
		for (; e;) {
			if (a$1(e, t)) return e;
			e = e.parentElement;
		}
		return null;
	}, s$1 = (e) => {
		e = e || document.documentElement;
		let t = e.requestFullscreen || e.webkitRequestFullscreen || e.webkitRequestFullScreen || e.mozRequestFullScreen || e.msRequestFullscreen;
		t && t.apply(e);
	}, c$1 = (e, t, n, r = "") => {
		let i = e.querySelectorAll("." + n);
		for (let t = 0; t < i.length; t++) {
			let n = i[t];
			if (n.parentNode === e) return n;
		}
		let a = document.createElement(t);
		return a.className = n, a.innerHTML = r, e.appendChild(a), a;
	}, l$1 = (e) => {
		let t = document.createElement("style");
		return e && e.length > 0 && t.appendChild(document.createTextNode(e)), document.head.appendChild(t), t;
	}, u$1 = () => {
		let e = {};
		location.search.replace(/[A-Z0-9]+?=([\w\.%-]*)/gi, (t) => {
			let n = t.split("=").shift(), r = t.split("=").pop();
			return n && r !== void 0 && (e[n] = r), t;
		});
		for (let t in e) {
			let n = e[t];
			e[t] = r$1(unescape(n));
		}
		return e.dependencies !== void 0 && delete e.dependencies, e;
	}, d$1 = (e, t = 0) => {
		if (e) {
			var n;
			let r, i = e.style.height;
			return e.style.height = "0px", e.parentElement && (e.parentElement.style.height = "auto"), r = t - (((n = e.parentElement) == null ? void 0 : n.offsetHeight) || 0), e.style.height = i + "px", e.parentElement && e.parentElement.style.removeProperty("height"), r;
		}
		return t;
	}, f$1 = {
		mp4: "video/mp4",
		m4a: "video/mp4",
		ogv: "video/ogg",
		mpeg: "video/mpeg",
		webm: "video/webm"
	}, p$1 = (e = "") => {
		let t = e.split(".").pop();
		return t ? f$1[t] : void 0;
	}, m$1 = (e = "") => encodeURI(e).replace(/%5B/g, "[").replace(/%5D/g, "]").replace(/[!'()*]/g, (e) => `%${e.charCodeAt(0).toString(16).toUpperCase()}`), h$1 = navigator.userAgent, g$1 = /(iphone|ipod|ipad|android)/gi.test(h$1) || navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1;
	var _$1 = /android/gi.test(h$1), v$1 = function(e) {
		if (e) {
			var t = function(e) {
				return [].slice.call(e);
			}, n = 0, r = 1, i = 2, a = 3, o = [], s = null, c = "requestAnimationFrame" in e ? function() {
				var t = arguments.length > 0 && arguments[0] !== void 0 ? arguments[0] : { sync: false };
				e.cancelAnimationFrame(s);
				var n = function() {
					return u(o.filter((function(e) {
						return e.dirty && e.active;
					})));
				};
				if (t.sync) return n();
				s = e.requestAnimationFrame(n);
			} : function() {}, l = function(e) {
				return function(t) {
					o.forEach((function(t) {
						return t.dirty = e;
					})), c(t);
				};
			}, u = function(e) {
				e.filter((function(e) {
					return !e.styleComputed;
				})).forEach((function(e) {
					e.styleComputed = m(e);
				})), e.filter(h).forEach(g);
				var t = e.filter(p);
				t.forEach(f), t.forEach((function(e) {
					g(e), d(e);
				})), t.forEach(_);
			}, d = function(e) {
				return e.dirty = n;
			}, f = function(e) {
				e.availableWidth = e.element.parentNode.clientWidth, e.currentWidth = e.element.scrollWidth, e.previousFontSize = e.currentFontSize, e.currentFontSize = Math.min(Math.max(e.minSize, e.availableWidth / e.currentWidth * e.previousFontSize), e.maxSize), e.whiteSpace = e.multiLine && e.currentFontSize === e.minSize ? "normal" : "nowrap";
			}, p = function(e) {
				return e.dirty !== i || e.dirty === i && e.element.parentNode.clientWidth !== e.availableWidth;
			}, m = function(t) {
				var n = e.getComputedStyle(t.element, null);
				return t.currentFontSize = parseFloat(n.getPropertyValue("font-size")), t.display = n.getPropertyValue("display"), t.whiteSpace = n.getPropertyValue("white-space"), true;
			}, h = function(e) {
				var t = false;
				return !e.preStyleTestCompleted && (/inline-/.test(e.display) || (t = true, e.display = "inline-block"), e.whiteSpace !== "nowrap" && (t = true, e.whiteSpace = "nowrap"), e.preStyleTestCompleted = true, t);
			}, g = function(e) {
				e.element.style.whiteSpace = e.whiteSpace, e.element.style.display = e.display, e.element.style.fontSize = e.currentFontSize + "px";
			}, _ = function(e) {
				e.element.dispatchEvent(new CustomEvent("fit", { detail: {
					oldValue: e.previousFontSize,
					newValue: e.currentFontSize,
					scaleFactor: e.currentFontSize / e.previousFontSize
				} }));
			}, v = function(e, t) {
				return function(n) {
					e.dirty = t, e.active && c(n);
				};
			}, y = function(e) {
				return function() {
					o = o.filter((function(t) {
						return t.element !== e.element;
					})), e.observeMutations && e.observer.disconnect(), e.element.style.whiteSpace = e.originalStyle.whiteSpace, e.element.style.display = e.originalStyle.display, e.element.style.fontSize = e.originalStyle.fontSize;
				};
			}, b = function(e) {
				return function() {
					e.active || (e.active = true, c());
				};
			}, x = function(e) {
				return function() {
					return e.active = false;
				};
			}, S = function(e) {
				e.observeMutations && (e.observer = new MutationObserver(v(e, r)), e.observer.observe(e.element, e.observeMutations));
			}, ee = {
				minSize: 16,
				maxSize: 512,
				multiLine: true,
				observeMutations: "MutationObserver" in e && {
					subtree: true,
					childList: true,
					characterData: true
				}
			}, C = null, w = function() {
				e.clearTimeout(C), C = e.setTimeout(l(i), E.observeWindowDelay);
			}, te = ["resize", "orientationchange"];
			return Object.defineProperty(E, "observeWindow", { set: function(t) {
				var n = `${t ? "add" : "remove"}EventListener`;
				te.forEach((function(t) {
					e[n](t, w);
				}));
			} }), E.observeWindow = true, E.observeWindowDelay = 100, E.fitAll = l(a), E;
		}
		function T(e, t) {
			var n = Object.assign({}, ee, t), r = e.map((function(e) {
				var t = Object.assign({}, n, {
					element: e,
					active: true
				});
				return function(e) {
					e.originalStyle = {
						whiteSpace: e.element.style.whiteSpace,
						display: e.element.style.display,
						fontSize: e.element.style.fontSize
					}, S(e), e.newbie = true, e.dirty = true, o.push(e);
				}(t), {
					element: e,
					fit: v(t, a),
					unfreeze: b(t),
					freeze: x(t),
					unsubscribe: y(t)
				};
			}));
			return c(), r;
		}
		function E(e) {
			var n = arguments.length > 1 && arguments[1] !== void 0 ? arguments[1] : {};
			return typeof e == "string" ? T(t(document.querySelectorAll(e)), n) : T([e], n)[0];
		}
	}(typeof window > "u" ? null : window);
	//#endregion
	//#region \0@oxc-project+runtime@0.146.0/helpers/esm/typeof.js
	function y$1(e) {
		"@babel/helpers - typeof";
		return y$1 = typeof Symbol == "function" && typeof Symbol.iterator == "symbol" ? function(e) {
			return typeof e;
		} : function(e) {
			return e && typeof Symbol == "function" && e.constructor === Symbol && e !== Symbol.prototype ? "symbol" : typeof e;
		}, y$1(e);
	}
	//#endregion
	//#region \0@oxc-project+runtime@0.146.0/helpers/esm/toPrimitive.js
	function b$1(e, t) {
		if (y$1(e) != "object" || !e) return e;
		var n = e[Symbol.toPrimitive];
		if (n !== void 0) {
			var r = n.call(e, t);
			if (y$1(r) != "object") return r;
			throw TypeError("@@toPrimitive must return a primitive value.");
		}
		return (t === "string" ? String : Number)(e);
	}
	//#endregion
	//#region \0@oxc-project+runtime@0.146.0/helpers/esm/toPropertyKey.js
	function x$1(e) {
		var t = b$1(e, "string");
		return y$1(t) == "symbol" ? t : t + "";
	}
	//#endregion
	//#region \0@oxc-project+runtime@0.146.0/helpers/esm/defineProperty.js
	function S$1(e, t, n) {
		return (t = x$1(t)) in e ? Object.defineProperty(e, t, {
			value: n,
			enumerable: true,
			configurable: true,
			writable: true
		}) : e[t] = n, e;
	}
	//#endregion
	//#region js/controllers/slidecontent.js
	var ee$1 = class ee {
		constructor(e) {
			S$1(this, "allowedToPlayAudio", null), this.Reveal = e, this.startEmbeddedMedia = this.startEmbeddedMedia.bind(this), this.startEmbeddedIframe = this.startEmbeddedIframe.bind(this), this.preventIframeAutoFocus = this.preventIframeAutoFocus.bind(this), this.ensureMobileMediaPlaying = this.ensureMobileMediaPlaying.bind(this), this.failedAudioPlaybackTargets = /* @__PURE__ */ new Set(), this.failedVideoPlaybackTargets = /* @__PURE__ */ new Set(), this.failedMutedVideoPlaybackTargets = /* @__PURE__ */ new Set(), this.renderMediaPlayButton();
		}
		renderMediaPlayButton() {
			this.mediaPlayButton = document.createElement("button"), this.mediaPlayButton.className = "r-overlay-button r-media-play-button", this.mediaPlayButton.addEventListener("click", () => {
				this.resetTemporarilyMutedMedia(), (/* @__PURE__ */ new Set([
					...this.failedAudioPlaybackTargets,
					...this.failedVideoPlaybackTargets,
					...this.failedMutedVideoPlaybackTargets
				])).forEach((e) => {
					this.startEmbeddedMedia({ target: e });
				}), this.clearMediaPlaybackErrors();
			});
		}
		shouldPreload(e) {
			if (this.Reveal.isScrollView()) return true;
			let t = this.Reveal.getConfig().preloadIframes;
			return typeof t != "boolean" && (t = e.hasAttribute("data-preload")), t;
		}
		load(e, n = {}) {
			let r = this.Reveal.getConfig().display;
			if (r.includes("!important")) {
				let t = r.replace(/\s*!important\s*$/, "").trim();
				e.style.setProperty("display", t, "important");
			} else e.style.display = r;
			t$1(e, "img[data-src], video[data-src], audio[data-src], iframe[data-src]").forEach((e) => {
				let t = e.tagName === "IFRAME";
				(!t || this.shouldPreload(e)) && (e.setAttribute("src", e.getAttribute("data-src")), e.setAttribute("data-lazy-loaded", ""), e.removeAttribute("data-src"), t && e.addEventListener("load", this.preventIframeAutoFocus));
			}), t$1(e, "video, audio").forEach((e) => {
				let n = 0;
				t$1(e, "source[data-src]").forEach((e) => {
					e.setAttribute("src", e.getAttribute("data-src")), e.removeAttribute("data-src"), e.setAttribute("data-lazy-loaded", ""), n += 1;
				}), g$1 && e.tagName === "VIDEO" && e.setAttribute("playsinline", ""), n > 0 && e.load();
			});
			let i = e.slideBackgroundElement;
			if (i) {
				i.style.display = "block";
				let t = e.slideBackgroundContentElement, r = e.getAttribute("data-background-iframe");
				if (i.hasAttribute("data-loaded") === false) {
					i.setAttribute("data-loaded", "true");
					let a = e.getAttribute("data-background-image"), o = e.getAttribute("data-background-video"), s = e.hasAttribute("data-background-video-loop"), c = e.hasAttribute("data-background-video-muted");
					if (a) /^data:/.test(a.trim()) ? t.style.backgroundImage = `url(${a.trim()})` : t.style.backgroundImage = a.split(",").map((e) => `url(${m$1(decodeURI(e.trim()))})`).join(",");
					else if (o) {
						let e = document.createElement("video");
						s && e.setAttribute("loop", ""), (c || this.Reveal.isSpeakerNotes()) && (e.muted = true), g$1 && e.setAttribute("playsinline", ""), o.split(",").forEach((t) => {
							let n = document.createElement("source");
							n.setAttribute("src", t);
							let r = p$1(t);
							r && n.setAttribute("type", r), e.appendChild(n);
						}), t.appendChild(e);
					} else if (r && n.excludeIframes !== true) {
						let e = document.createElement("iframe");
						e.setAttribute("allowfullscreen", ""), e.setAttribute("mozallowfullscreen", ""), e.setAttribute("webkitallowfullscreen", ""), e.setAttribute("allow", "autoplay"), e.setAttribute("data-src", r), e.style.width = "100%", e.style.height = "100%", e.style.maxHeight = "100%", e.style.maxWidth = "100%", t.appendChild(e);
					}
				}
				let a = t.querySelector("iframe[data-src]");
				a && this.shouldPreload(i) && !/autoplay=(1|true|yes)/gi.test(r) && a.getAttribute("src") !== r && a.setAttribute("src", r);
			}
			this.layout(e);
		}
		layout(e) {
			Array.from(e.querySelectorAll(".r-fit-text")).forEach((e) => {
				v$1(e, {
					minSize: 24,
					maxSize: this.Reveal.getConfig().height * .8,
					observeMutations: false,
					observeWindow: false
				});
			});
		}
		unload(e) {
			e.style.display = "none";
			let n = this.Reveal.getSlideBackground(e);
			n && (n.style.display = "none", t$1(n, "iframe[src]").forEach((e) => {
				e.removeAttribute("src");
			})), t$1(e, "video[data-lazy-loaded][src], audio[data-lazy-loaded][src], iframe[data-lazy-loaded][src]").forEach((e) => {
				e.setAttribute("data-src", e.getAttribute("src")), e.removeAttribute("src");
			}), t$1(e, "video[data-lazy-loaded] source[src], audio source[src]").forEach((e) => {
				e.setAttribute("data-src", e.getAttribute("src")), e.removeAttribute("src");
			});
		}
		formatEmbeddedContent() {
			let e = (e, n, r) => {
				t$1(this.Reveal.getSlidesElement(), "iframe[" + e + "*=\"" + n + "\"]").forEach((t) => {
					let n = t.getAttribute(e);
					n && n.indexOf(r) === -1 && t.setAttribute(e, n + (/\?/.test(n) ? "&" : "?") + r);
				});
			};
			e("src", "youtube.com/embed/", "enablejsapi=1"), e("data-src", "youtube.com/embed/", "enablejsapi=1"), e("src", "player.vimeo.com/", "api=1"), e("data-src", "player.vimeo.com/", "api=1");
		}
		startEmbeddedContent(e) {
			if (e) {
				let n = this.Reveal.isSpeakerNotes();
				t$1(e, "img[src$=\".gif\"]").forEach((e) => {
					e.setAttribute("src", e.getAttribute("src"));
				}), t$1(e, "video, audio").forEach((e) => {
					if (o$1(e, ".fragment") && !o$1(e, ".fragment.visible")) return;
					let t = this.Reveal.getConfig().autoPlayMedia;
					if (typeof t != "boolean" && (t = e.hasAttribute("data-autoplay") || !!o$1(e, ".slide-background")), t && typeof e.play == "function") {
						if (n && !e.muted) return;
						e.readyState > 1 ? this.startEmbeddedMedia({ target: e }) : g$1 ? (e.addEventListener("canplay", this.ensureMobileMediaPlaying), this.playMediaElement(e)) : (e.removeEventListener("loadeddata", this.startEmbeddedMedia), e.addEventListener("loadeddata", this.startEmbeddedMedia));
					}
				}), n || (t$1(e, "iframe[src]").forEach((e) => {
					o$1(e, ".fragment") && !o$1(e, ".fragment.visible") || this.startEmbeddedIframe({ target: e });
				}), t$1(e, "iframe[data-src]").forEach((e) => {
					o$1(e, ".fragment") && !o$1(e, ".fragment.visible") || e.getAttribute("src") !== e.getAttribute("data-src") && (e.removeEventListener("load", this.startEmbeddedIframe), e.addEventListener("load", this.startEmbeddedIframe), e.setAttribute("src", e.getAttribute("data-src")));
				}));
			}
		}
		ensureMobileMediaPlaying(e) {
			let t = e.target;
			typeof t.getVideoPlaybackQuality == "function" && setTimeout(() => {
				let e = t.paused === false, n = t.getVideoPlaybackQuality().totalVideoFrames;
				e && n === 0 && (t.load(), t.play());
			}, 1e3);
		}
		startEmbeddedMedia(e) {
			let t = !!o$1(e.target, "html"), n = !!o$1(e.target, ".present");
			t && n && (e.target.paused || e.target.ended) && (e.target.currentTime = 0, this.playMediaElement(e.target)), e.target.removeEventListener("loadeddata", this.startEmbeddedMedia);
		}
		playMediaElement(e) {
			let t = e.play();
			t && typeof t.catch == "function" && t.then(() => {
				e.muted || (this.allowedToPlayAudio = true);
			}).catch((t) => {
				if (t.name === "NotAllowedError") {
					if (this.allowedToPlayAudio = false, e.tagName === "VIDEO") {
						this.onVideoPlaybackNotAllowed(e);
						let t = !!o$1(e, "html"), n = !!o$1(e, ".present"), r = e.muted;
						t && n && !r && (e.setAttribute("data-muted-by-reveal", "true"), e.muted = true, e.play().catch(() => {
							this.onMutedVideoPlaybackNotAllowed(e);
						}));
					} else e.tagName === "AUDIO" && this.onAudioPlaybackNotAllowed(e);
				}
			});
		}
		startEmbeddedIframe(e) {
			let t = e.target;
			if (this.preventIframeAutoFocus(e), t && t.contentWindow) {
				let n = !!o$1(e.target, "html"), r = !!o$1(e.target, ".present");
				if (n && r) {
					let e = this.Reveal.getConfig().autoPlayMedia;
					typeof e != "boolean" && (e = t.hasAttribute("data-autoplay") || !!o$1(t, ".slide-background")), /youtube\.com\/embed\//.test(t.getAttribute("src")) && e ? t.contentWindow.postMessage("{\"event\":\"command\",\"func\":\"playVideo\",\"args\":\"\"}", "*") : /player\.vimeo\.com\//.test(t.getAttribute("src")) && e ? t.contentWindow.postMessage("{\"method\":\"play\"}", "*") : t.contentWindow.postMessage("slide:start", "*");
				}
			}
		}
		stopEmbeddedContent(n, r = {}) {
			r = e$1({ unloadIframes: true }, r), n && n.parentNode && (t$1(n, "video, audio").forEach((e) => {
				!e.hasAttribute("data-ignore") && typeof e.pause == "function" && (e.setAttribute("data-paused-by-reveal", ""), e.pause(), g$1 && e.removeEventListener("canplay", this.ensureMobileMediaPlaying));
			}), t$1(n, "iframe").forEach((e) => {
				e.contentWindow && e.contentWindow.postMessage("slide:stop", "*"), e.removeEventListener("load", this.preventIframeAutoFocus), e.removeEventListener("load", this.startEmbeddedIframe);
			}), t$1(n, "iframe[src*=\"youtube.com/embed/\"]").forEach((e) => {
				!e.hasAttribute("data-ignore") && e.contentWindow && typeof e.contentWindow.postMessage == "function" && e.contentWindow.postMessage("{\"event\":\"command\",\"func\":\"pauseVideo\",\"args\":\"\"}", "*");
			}), t$1(n, "iframe[src*=\"player.vimeo.com/\"]").forEach((e) => {
				!e.hasAttribute("data-ignore") && e.contentWindow && typeof e.contentWindow.postMessage == "function" && e.contentWindow.postMessage("{\"method\":\"pause\"}", "*");
			}), r.unloadIframes === true && t$1(n, "iframe[data-src]").forEach((e) => {
				e.setAttribute("src", "about:blank"), e.removeAttribute("src");
			}));
		}
		isAllowedToPlayAudio() {
			return this.allowedToPlayAudio;
		}
		showPlayOrUnmuteButton() {
			let e = this.failedAudioPlaybackTargets.size, t = this.failedVideoPlaybackTargets.size, n = this.failedMutedVideoPlaybackTargets.size, r = "Play media";
			n > 0 ? r = "Play video" : t > 0 ? r = "Unmute video" : e > 0 && (r = "Play audio"), this.mediaPlayButton.textContent = r, this.Reveal.getRevealElement().appendChild(this.mediaPlayButton);
		}
		onAudioPlaybackNotAllowed(e) {
			this.failedAudioPlaybackTargets.add(e), this.showPlayOrUnmuteButton(e);
		}
		onVideoPlaybackNotAllowed(e) {
			this.failedVideoPlaybackTargets.add(e), this.showPlayOrUnmuteButton();
		}
		onMutedVideoPlaybackNotAllowed(e) {
			this.failedMutedVideoPlaybackTargets.add(e), this.showPlayOrUnmuteButton();
		}
		resetTemporarilyMutedMedia() {
			(/* @__PURE__ */ new Set([
				...this.failedAudioPlaybackTargets,
				...this.failedVideoPlaybackTargets,
				...this.failedMutedVideoPlaybackTargets
			])).forEach((e) => {
				e.hasAttribute("data-muted-by-reveal") && (e.muted = false, e.removeAttribute("data-muted-by-reveal"));
			});
		}
		clearMediaPlaybackErrors() {
			this.resetTemporarilyMutedMedia(), this.failedAudioPlaybackTargets.clear(), this.failedVideoPlaybackTargets.clear(), this.failedMutedVideoPlaybackTargets.clear(), this.mediaPlayButton && this.mediaPlayButton.parentNode && this.mediaPlayButton.remove();
		}
		preventIframeAutoFocus(e) {
			let t = e.target;
			if (t && this.Reveal.getConfig().preventIframeAutoFocus) {
				let e = 0, n = () => {
					document.activeElement === t ? document.activeElement.blur() : e < 1e3 && (e += 100, setTimeout(n, 100));
				};
				setTimeout(n, 100);
			}
		}
		afterSlideChanged() {
			this.clearMediaPlaybackErrors();
		}
	}, C$1 = ".slides section", w$1 = ".slides>section", te$1 = ".slides>section.present>section", T$1 = ".backgrounds>.slide-background", E$1 = /registerPlugin|registerKeyboardShortcut|addKeyBinding|addEventListener|showPreview|previewIframe/, ne$1 = class ne {
		constructor(e) {
			this.Reveal = e;
		}
		render() {
			this.element = document.createElement("div"), this.element.className = "slide-number", this.Reveal.getRevealElement().appendChild(this.element);
		}
		configure(e, t) {
			let n = "none";
			e.slideNumber && !this.Reveal.isPrintView() && (e.showSlideNumber === "all" || e.showSlideNumber === "speaker" && this.Reveal.isSpeakerNotes()) && (n = "block"), this.element.style.display = n;
		}
		update() {
			this.Reveal.getConfig().slideNumber && this.element && (this.element.innerHTML = this.getSlideNumber());
		}
		getSlideNumber(e = this.Reveal.getCurrentSlide()) {
			let t = this.Reveal.getConfig(), n, r = "h.v";
			if (typeof t.slideNumber == "function") n = t.slideNumber(e);
			else {
				typeof t.slideNumber == "string" && (r = t.slideNumber), !/c/.test(r) && this.Reveal.getHorizontalSlides().length === 1 && (r = "c");
				let i = e && e.dataset.visibility === "uncounted" ? 0 : 1;
				switch (n = [], r) {
					case "c":
						n.push(this.Reveal.getSlidePastCount(e) + i);
						break;
					case "c/t":
						n.push(this.Reveal.getSlidePastCount(e) + i, "/", this.Reveal.getTotalSlides());
						break;
					default:
						let t = this.Reveal.getIndices(e);
						n.push(t.h + i);
						let a = r === "h/v" ? "/" : ".";
						this.Reveal.isVerticalSlide(e) && n.push(a, t.v + 1);
				}
			}
			let i = "#" + this.Reveal.location.getHash(e);
			return this.formatNumber(n[0], n[1], n[2], i);
		}
		formatNumber(e, t, n, r = "#" + this.Reveal.location.getHash()) {
			return typeof n == "number" && !isNaN(n) ? `<a href="${r}">
					<span class="slide-number-a">${e}</span>
					<span class="slide-number-delimiter">${t}</span>
					<span class="slide-number-b">${n}</span>
					</a>` : `<a href="${r}">
					<span class="slide-number-a">${e}</span>
					</a>`;
		}
		destroy() {
			this.element.remove();
		}
	}, re$1 = class re {
		constructor(e) {
			this.Reveal = e, this.onInput = this.onInput.bind(this), this.onBlur = this.onBlur.bind(this), this.onKeyDown = this.onKeyDown.bind(this);
		}
		render() {
			this.element = document.createElement("div"), this.element.className = "jump-to-slide", this.jumpInput = document.createElement("input"), this.jumpInput.type = "text", this.jumpInput.className = "jump-to-slide-input", this.jumpInput.placeholder = "Jump to slide", this.jumpInput.addEventListener("input", this.onInput), this.jumpInput.addEventListener("keydown", this.onKeyDown), this.jumpInput.addEventListener("blur", this.onBlur), this.element.appendChild(this.jumpInput);
		}
		show() {
			this.indicesOnShow = this.Reveal.getIndices(), this.Reveal.getRevealElement().appendChild(this.element), this.jumpInput.focus();
		}
		hide() {
			this.isVisible() && (this.element.remove(), this.jumpInput.value = "", clearTimeout(this.jumpTimeout), delete this.jumpTimeout);
		}
		isVisible() {
			return !!this.element.parentNode;
		}
		jump() {
			clearTimeout(this.jumpTimeout), delete this.jumpTimeout;
			let e = this.jumpInput.value.trim(""), t;
			if (/^\d+$/.test(e)) {
				let n = this.Reveal.getConfig().slideNumber;
				if (n === "c" || n === "c/t") {
					let n = this.Reveal.getSlides()[parseInt(e, 10) - 1];
					n && (t = this.Reveal.getIndices(n));
				}
			}
			return t || (/^\d+\.\d+$/.test(e) && (e = e.replace(".", "/")), t = this.Reveal.location.getIndicesFromHash(e, { oneBasedIndex: true })), !t && /\S+/i.test(e) && e.length > 1 && (t = this.search(e)), t && e !== "" ? (this.Reveal.slide(t.h, t.v, t.f), true) : (this.Reveal.slide(this.indicesOnShow.h, this.indicesOnShow.v, this.indicesOnShow.f), false);
		}
		jumpAfter(e) {
			clearTimeout(this.jumpTimeout), this.jumpTimeout = setTimeout(() => this.jump(), e);
		}
		search(e) {
			let t = RegExp("\\b" + e.trim() + "\\b", "i"), n = this.Reveal.getSlides().find((e) => t.test(e.innerText));
			return n ? this.Reveal.getIndices(n) : null;
		}
		cancel() {
			this.Reveal.slide(this.indicesOnShow.h, this.indicesOnShow.v, this.indicesOnShow.f), this.hide();
		}
		confirm() {
			this.jump(), this.hide();
		}
		destroy() {
			this.jumpInput.removeEventListener("input", this.onInput), this.jumpInput.removeEventListener("keydown", this.onKeyDown), this.jumpInput.removeEventListener("blur", this.onBlur), this.element.remove();
		}
		onKeyDown(e) {
			e.keyCode === 13 ? this.confirm() : e.keyCode === 27 && (this.cancel(), e.stopImmediatePropagation());
		}
		onInput(e) {
			this.jumpAfter(200);
		}
		onBlur() {
			setTimeout(() => this.hide(), 1);
		}
	}, D$1 = (e) => {
		let t = e.match(/^#([0-9a-f]{3})$/i);
		if (t && t[1]) {
			let e = t[1];
			return {
				r: parseInt(e.charAt(0), 16) * 17,
				g: parseInt(e.charAt(1), 16) * 17,
				b: parseInt(e.charAt(2), 16) * 17
			};
		}
		let n = e.match(/^#([0-9a-f]{6})$/i);
		if (n && n[1]) {
			let e = n[1];
			return {
				r: parseInt(e.slice(0, 2), 16),
				g: parseInt(e.slice(2, 4), 16),
				b: parseInt(e.slice(4, 6), 16)
			};
		}
		let r = e.match(/^rgb\s*\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*\)$/i);
		if (r) return {
			r: parseInt(r[1], 10),
			g: parseInt(r[2], 10),
			b: parseInt(r[3], 10)
		};
		let i = e.match(/^rgba\s*\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*,\s*([\d]+|[\d]*.[\d]+)\s*\)$/i);
		return i ? {
			r: parseInt(i[1], 10),
			g: parseInt(i[2], 10),
			b: parseInt(i[3], 10),
			a: parseFloat(i[4])
		} : null;
	}, ie$1 = (e) => (typeof e == "string" && (e = D$1(e)), e ? (e.r * 299 + e.g * 587 + e.b * 114) / 1e3 : null), ae$1 = class ae {
		constructor(e) {
			this.Reveal = e;
		}
		render() {
			this.element = document.createElement("div"), this.element.className = "backgrounds", this.Reveal.getRevealElement().appendChild(this.element);
		}
		create() {
			this.element.innerHTML = "", this.element.classList.add("no-transition"), this.Reveal.getHorizontalSlides().forEach((e) => {
				let n = this.createBackground(e, this.element);
				t$1(e, "section").forEach((e) => {
					this.createBackground(e, n), n.classList.add("stack");
				});
			}), this.Reveal.getConfig().parallaxBackgroundImage ? (this.element.style.backgroundImage = "url(\"" + this.Reveal.getConfig().parallaxBackgroundImage + "\")", this.element.style.backgroundSize = this.Reveal.getConfig().parallaxBackgroundSize, this.element.style.backgroundRepeat = this.Reveal.getConfig().parallaxBackgroundRepeat, this.element.style.backgroundPosition = this.Reveal.getConfig().parallaxBackgroundPosition, setTimeout(() => {
				this.Reveal.getRevealElement().classList.add("has-parallax-background");
			}, 1)) : (this.element.style.backgroundImage = "", this.Reveal.getRevealElement().classList.remove("has-parallax-background"));
		}
		createBackground(e, t) {
			let n = document.createElement("div");
			n.className = "slide-background " + e.className.replace(/present|past|future/, "");
			let r = document.createElement("div");
			return r.className = "slide-background-content", n.appendChild(r), t.appendChild(n), e.slideBackgroundElement = n, e.slideBackgroundContentElement = r, this.sync(e), n;
		}
		sync(e) {
			let t = e.slideBackgroundElement, n = e.slideBackgroundContentElement, r = {
				background: e.getAttribute("data-background"),
				backgroundSize: e.getAttribute("data-background-size"),
				backgroundImage: e.getAttribute("data-background-image"),
				backgroundVideo: e.getAttribute("data-background-video"),
				backgroundIframe: e.getAttribute("data-background-iframe"),
				backgroundColor: e.getAttribute("data-background-color"),
				backgroundGradient: e.getAttribute("data-background-gradient"),
				backgroundRepeat: e.getAttribute("data-background-repeat"),
				backgroundPosition: e.getAttribute("data-background-position"),
				backgroundTransition: e.getAttribute("data-background-transition"),
				backgroundOpacity: e.getAttribute("data-background-opacity")
			}, i = e.hasAttribute("data-preload");
			e.classList.remove("has-dark-background"), e.classList.remove("has-light-background"), t.removeAttribute("data-loaded"), t.removeAttribute("data-background-hash"), t.removeAttribute("data-background-size"), t.removeAttribute("data-background-transition"), t.style.backgroundColor = "", n.style.backgroundSize = "", n.style.backgroundRepeat = "", n.style.backgroundPosition = "", n.style.backgroundImage = "", n.style.opacity = "", n.innerHTML = "", r.background && (/^(http|file|\/\/)/gi.test(r.background) || /\.(svg|png|jpg|jpeg|gif|bmp|webp)([?#\s]|$)/gi.test(r.background) ? e.setAttribute("data-background-image", r.background) : t.style.background = r.background), (r.background || r.backgroundColor || r.backgroundGradient || r.backgroundImage || r.backgroundVideo || r.backgroundIframe) && t.setAttribute("data-background-hash", r.background + r.backgroundSize + r.backgroundImage + r.backgroundVideo + r.backgroundIframe + r.backgroundColor + r.backgroundGradient + r.backgroundRepeat + r.backgroundPosition + r.backgroundTransition + r.backgroundOpacity), r.backgroundSize && t.setAttribute("data-background-size", r.backgroundSize), r.backgroundColor && (t.style.backgroundColor = r.backgroundColor), r.backgroundGradient && (t.style.backgroundImage = r.backgroundGradient), r.backgroundTransition && t.setAttribute("data-background-transition", r.backgroundTransition), i && t.setAttribute("data-preload", ""), r.backgroundSize && (n.style.backgroundSize = r.backgroundSize), r.backgroundRepeat && (n.style.backgroundRepeat = r.backgroundRepeat), r.backgroundPosition && (n.style.backgroundPosition = r.backgroundPosition), r.backgroundOpacity && (n.style.opacity = r.backgroundOpacity);
			let a = this.getContrastClass(e);
			typeof a == "string" && e.classList.add(a);
		}
		getContrastClass(e) {
			let t = e.slideBackgroundElement, n = e.getAttribute("data-background-color");
			if (!n || !D$1(n)) {
				let e = window.getComputedStyle(t);
				e && e.backgroundColor && (n = e.backgroundColor);
			}
			if (n) {
				let e = D$1(n);
				if (e && e.a !== 0) return ie$1(n) < 128 ? "has-dark-background" : "has-light-background";
			}
			return null;
		}
		bubbleSlideContrastClassToElement(e, t) {
			["has-light-background", "has-dark-background"].forEach((n) => {
				e.classList.contains(n) ? t.classList.add(n) : t.classList.remove(n);
			}, this);
		}
		update(e = false) {
			let n = this.Reveal.getConfig(), r = this.Reveal.getCurrentSlide(), i = this.Reveal.getIndices(), a = null, o = n.rtl ? "future" : "past", s = n.rtl ? "past" : "future";
			if (Array.from(this.element.childNodes).forEach((n, r) => {
				n.classList.remove("past", "present", "future"), r < i.h ? n.classList.add(o) : r > i.h ? n.classList.add(s) : (n.classList.add("present"), a = n), (e || r === i.h) && t$1(n, ".slide-background").forEach((e, t) => {
					e.classList.remove("past", "present", "future");
					let n = typeof i.v == "number" ? i.v : 0;
					t < n ? e.classList.add("past") : t > n ? e.classList.add("future") : (e.classList.add("present"), r === i.h && (a = e));
				});
			}), this.previousBackground && !this.previousBackground.closest("body") && (this.previousBackground = null), a && this.previousBackground) {
				let e = this.previousBackground.getAttribute("data-background-hash"), t = a.getAttribute("data-background-hash");
				if (t && t === e && a !== this.previousBackground) {
					this.element.classList.add("no-transition");
					let e = a.querySelector("video"), t = this.previousBackground.querySelector("video");
					if (e && t) {
						let n = e.parentNode;
						t.parentNode.appendChild(e), n.appendChild(t);
					}
				}
			}
			let c = a !== this.previousBackground;
			if (c && this.previousBackground && this.Reveal.slideContent.stopEmbeddedContent(this.previousBackground, { unloadIframes: !this.Reveal.slideContent.shouldPreload(this.previousBackground) }), c && a) {
				this.Reveal.slideContent.startEmbeddedContent(a);
				let e = a.querySelector(".slide-background-content");
				if (e) {
					let t = e.style.backgroundImage || "";
					/\.gif/i.test(t) && (e.style.backgroundImage = "", window.getComputedStyle(e).opacity, e.style.backgroundImage = t);
				}
				this.previousBackground = a;
			}
			r && this.bubbleSlideContrastClassToElement(r, this.Reveal.getRevealElement()), setTimeout(() => {
				this.element.classList.remove("no-transition");
			}, 10);
		}
		updateParallax() {
			let e = this.Reveal.getIndices();
			if (this.Reveal.getConfig().parallaxBackgroundImage) {
				let t = this.Reveal.getHorizontalSlides(), n = this.Reveal.getVerticalSlides(), r = this.element.style.backgroundSize.split(" "), i, a;
				r.length === 1 ? i = a = parseInt(r[0], 10) : (i = parseInt(r[0], 10), a = parseInt(r[1], 10));
				let o = this.element.offsetWidth, s = t.length, c, l;
				c = typeof this.Reveal.getConfig().parallaxBackgroundHorizontal == "number" ? this.Reveal.getConfig().parallaxBackgroundHorizontal : s > 1 ? (i - o) / (s - 1) : 0, l = c * e.h * -1;
				let u = this.element.offsetHeight, d = n.length, f, p;
				f = typeof this.Reveal.getConfig().parallaxBackgroundVertical == "number" ? this.Reveal.getConfig().parallaxBackgroundVertical : (a - u) / (d - 1), p = d > 0 ? f * e.v : 0, this.element.style.backgroundPosition = l + "px " + -p + "px";
			}
		}
		destroy() {
			this.element.remove();
		}
	}, O$1 = 0, oe$1 = class oe {
		constructor(e) {
			this.Reveal = e;
		}
		run(e, t) {
			this.reset();
			let n = this.Reveal.getSlides(), r = n.indexOf(t), i = n.indexOf(e);
			if (e && t && e.hasAttribute("data-auto-animate") && t.hasAttribute("data-auto-animate") && e.getAttribute("data-auto-animate-id") === t.getAttribute("data-auto-animate-id") && !(r > i ? t : e).hasAttribute("data-auto-animate-restart")) {
				this.autoAnimateStyleSheet = this.autoAnimateStyleSheet || l$1();
				let n = this.getAutoAnimateOptions(t);
				e.dataset.autoAnimate = "pending", t.dataset.autoAnimate = "pending", n.slideDirection = r > i ? "forward" : "backward";
				let a = e.style.display === "none";
				a && (e.style.display = this.Reveal.getConfig().display);
				let o = this.getAutoAnimatableElements(e, t).map((e) => this.autoAnimateElements(e.from, e.to, e.options || {}, n, O$1++));
				if (a && (e.style.display = "none"), t.dataset.autoAnimateUnmatched !== "false" && this.Reveal.getConfig().autoAnimateUnmatched === true) {
					let e = n.duration * .8, r = n.duration * .2;
					this.getUnmatchedAutoAnimateElements(t).forEach((e) => {
						let t = this.getAutoAnimateOptions(e, n), r = "unmatched";
						(t.duration !== n.duration || t.delay !== n.delay) && (r = "unmatched-" + O$1++, o.push(`[data-auto-animate="running"] [data-auto-animate-target="${r}"] { transition: opacity ${t.duration}s ease ${t.delay}s; }`)), e.dataset.autoAnimateTarget = r;
					}, this), o.push(`[data-auto-animate="running"] [data-auto-animate-target="unmatched"] { transition: opacity ${e}s ease ${r}s; }`);
				}
				this.autoAnimateStyleSheet.innerHTML = o.join(""), requestAnimationFrame(() => {
					this.autoAnimateStyleSheet && (getComputedStyle(this.autoAnimateStyleSheet).fontWeight, t.dataset.autoAnimate = "running");
				}), this.Reveal.dispatchEvent({
					type: "autoanimate",
					data: {
						fromSlide: e,
						toSlide: t,
						sheet: this.autoAnimateStyleSheet
					}
				});
			}
		}
		reset() {
			t$1(this.Reveal.getRevealElement(), "[data-auto-animate]:not([data-auto-animate=\"\"])").forEach((e) => {
				e.dataset.autoAnimate = "";
			}), t$1(this.Reveal.getRevealElement(), "[data-auto-animate-target]").forEach((e) => {
				delete e.dataset.autoAnimateTarget;
			}), this.autoAnimateStyleSheet && this.autoAnimateStyleSheet.parentNode && (this.autoAnimateStyleSheet.parentNode.removeChild(this.autoAnimateStyleSheet), this.autoAnimateStyleSheet = null);
		}
		autoAnimateElements(e, t, n, r, i) {
			e.dataset.autoAnimateTarget = "", t.dataset.autoAnimateTarget = i;
			let a = this.getAutoAnimateOptions(t, r);
			n.delay !== void 0 && (a.delay = n.delay), n.duration !== void 0 && (a.duration = n.duration), n.easing !== void 0 && (a.easing = n.easing);
			let o = this.getAutoAnimatableProperties("from", e, n), s = this.getAutoAnimatableProperties("to", t, n);
			if (t.classList.contains("fragment") && delete s.styles.opacity, n.translate !== false || n.scale !== false) {
				let e = this.Reveal.getScale(), t = {
					x: (o.x - s.x) / e,
					y: (o.y - s.y) / e,
					scaleX: o.width / s.width,
					scaleY: o.height / s.height
				};
				t.x = Math.round(t.x * 1e3) / 1e3, t.y = Math.round(t.y * 1e3) / 1e3, t.scaleX = Math.round(t.scaleX * 1e3) / 1e3, t.scaleX = Math.round(t.scaleX * 1e3) / 1e3;
				let r = n.translate !== false && (t.x !== 0 || t.y !== 0), i = n.scale !== false && (t.scaleX !== 0 || t.scaleY !== 0);
				if (r || i) {
					let e = [];
					r && e.push(`translate(${t.x}px, ${t.y}px)`), i && e.push(`scale(${t.scaleX}, ${t.scaleY})`), o.styles.transform = e.join(" "), o.styles["transform-origin"] = "top left", s.styles.transform = "none";
				}
			}
			for (let e in s.styles) {
				let t = s.styles[e], n = o.styles[e];
				t === n ? delete s.styles[e] : (t.explicitValue === true && (s.styles[e] = t.value), n.explicitValue === true && (o.styles[e] = n.value));
			}
			let c = "", l = Object.keys(s.styles);
			if (l.length > 0) {
				o.styles.transition = "none", s.styles.transition = `all ${a.duration}s ${a.easing} ${a.delay}s`, s.styles["transition-property"] = l.join(", "), s.styles["will-change"] = l.join(", ");
				let e = Object.keys(o.styles).map((e) => e + ": " + o.styles[e] + " !important;").join(""), t = Object.keys(s.styles).map((e) => e + ": " + s.styles[e] + " !important;").join("");
				c = "[data-auto-animate-target=\"" + i + "\"] {" + e + "}[data-auto-animate=\"running\"] [data-auto-animate-target=\"" + i + "\"] {" + t + "}";
			}
			return c;
		}
		getAutoAnimateOptions(t, n) {
			let r = {
				easing: this.Reveal.getConfig().autoAnimateEasing,
				duration: this.Reveal.getConfig().autoAnimateDuration,
				delay: 0
			};
			if (r = e$1(r, n), t.parentNode) {
				let e = o$1(t.parentNode, "[data-auto-animate-target]");
				e && (r = this.getAutoAnimateOptions(e, r));
			}
			return t.dataset.autoAnimateEasing && (r.easing = t.dataset.autoAnimateEasing), t.dataset.autoAnimateDuration && (r.duration = parseFloat(t.dataset.autoAnimateDuration)), t.dataset.autoAnimateDelay && (r.delay = parseFloat(t.dataset.autoAnimateDelay)), r;
		}
		getAutoAnimatableProperties(e, t, n) {
			let r = this.Reveal.getConfig(), i = { styles: [] };
			if (n.translate !== false || n.scale !== false) {
				let e;
				if (typeof n.measure == "function") e = n.measure(t);
				else if (r.center) e = t.getBoundingClientRect();
				else {
					let n = this.Reveal.getScale();
					e = {
						x: t.offsetLeft * n,
						y: t.offsetTop * n,
						width: t.offsetWidth * n,
						height: t.offsetHeight * n
					};
				}
				i.x = e.x, i.y = e.y, i.width = e.width, i.height = e.height;
			}
			let a = getComputedStyle(t);
			return (n.styles || r.autoAnimateStyles).forEach((t) => {
				let n;
				typeof t == "string" && (t = { property: t }), t.from !== void 0 && e === "from" ? n = {
					value: t.from,
					explicitValue: true
				} : t.to !== void 0 && e === "to" ? n = {
					value: t.to,
					explicitValue: true
				} : (t.property === "line-height" && (n = parseFloat(a["line-height"]) / parseFloat(a["font-size"])), isNaN(n) && (n = a[t.property])), n !== "" && (i.styles[t.property] = n);
			}), i;
		}
		getAutoAnimatableElements(e, t) {
			let n = (typeof this.Reveal.getConfig().autoAnimateMatcher == "function" ? this.Reveal.getConfig().autoAnimateMatcher : this.getAutoAnimatePairs).call(this, e, t), r = [];
			return n.filter((e, t) => {
				if (r.indexOf(e.to) === -1) return r.push(e.to), true;
			});
		}
		getAutoAnimatePairs(e, t) {
			let n = [], r = "h1, h2, h3, h4, h5, h6, p, li";
			return this.findAutoAnimateMatches(n, e, t, "[data-id]", (e) => e.nodeName + ":::" + e.getAttribute("data-id")), this.findAutoAnimateMatches(n, e, t, r, (e) => e.nodeName + ":::" + e.textContent.trim()), this.findAutoAnimateMatches(n, e, t, "img, video, iframe", (e) => e.nodeName + ":::" + (e.getAttribute("src") || e.getAttribute("data-src"))), this.findAutoAnimateMatches(n, e, t, "pre", (e) => e.nodeName + ":::" + e.textContent.trim()), n.forEach((e) => {
				a$1(e.from, r) ? e.options = { scale: false } : a$1(e.from, "pre") && (e.options = {
					scale: false,
					styles: ["width", "height"]
				}, this.findAutoAnimateMatches(n, e.from, e.to, ".hljs .hljs-ln-code", (e) => e.textContent, {
					scale: false,
					styles: [],
					measure: this.getLocalBoundingBox.bind(this)
				}), this.findAutoAnimateMatches(n, e.from, e.to, ".hljs .hljs-ln-numbers[data-line-number]", (e) => e.getAttribute("data-line-number"), {
					scale: false,
					styles: ["width"],
					measure: this.getLocalBoundingBox.bind(this)
				}));
			}, this), n;
		}
		getLocalBoundingBox(e) {
			let t = this.Reveal.getScale();
			return {
				x: Math.round(e.offsetLeft * t * 100) / 100,
				y: Math.round(e.offsetTop * t * 100) / 100,
				width: Math.round(e.offsetWidth * t * 100) / 100,
				height: Math.round(e.offsetHeight * t * 100) / 100
			};
		}
		findAutoAnimateMatches(e, t, n, r, i, a) {
			let o = {}, s = {};
			[].slice.call(t.querySelectorAll(r)).forEach((e, t) => {
				let n = i(e);
				typeof n == "string" && n.length && (o[n] = o[n] || [], o[n].push(e));
			}), [].slice.call(n.querySelectorAll(r)).forEach((t, n) => {
				let r = i(t);
				s[r] = s[r] || [], s[r].push(t);
				let c;
				if (o[r]) {
					let e = s[r].length - 1, t = o[r].length - 1;
					o[r][e] ? (c = o[r][e], o[r][e] = null) : o[r][t] && (c = o[r][t], o[r][t] = null);
				}
				c && e.push({
					from: c,
					to: t,
					options: a
				});
			});
		}
		getUnmatchedAutoAnimateElements(e) {
			return [].slice.call(e.children).reduce((e, t) => {
				let n = t.querySelector("[data-auto-animate-target]");
				return !t.hasAttribute("data-auto-animate-target") && !n && e.push(t), t.querySelector("[data-auto-animate-target]") && (e = e.concat(this.getUnmatchedAutoAnimateElements(t))), e;
			}, []);
		}
	}, k$1 = 500, se$1 = 4, ce$1 = 6, A$1 = 8, le$1 = class le {
		constructor(e) {
			this.Reveal = e, this.active = false, this.activeProgressBarPage = null, this.activeProgressBarTrigger = null, this.activatedCallbacks = [], this.onScroll = this.onScroll.bind(this);
		}
		activate() {
			if (this.active) return;
			let e = this.Reveal.getState();
			this.active = true, this.slideHTMLBeforeActivation = this.Reveal.getSlidesElement().innerHTML;
			let n = t$1(this.Reveal.getRevealElement(), w$1), r = t$1(this.Reveal.getRevealElement(), T$1);
			this.viewportElement.classList.add("loading-scroll-mode", "reveal-scroll");
			let i, a = window.getComputedStyle(this.viewportElement);
			a && a.background && (i = a.background);
			let o = [], s = n[0].parentNode, c, l = (e, t, n, a) => {
				let s;
				if (c && this.Reveal.shouldAutoAnimateBetween(c, e)) s = document.createElement("div"), s.className = "scroll-page-content scroll-auto-animate-page", s.style.display = "none", c.closest(".scroll-page-content").parentNode.appendChild(s);
				else {
					let e = document.createElement("div");
					if (e.className = "scroll-page", o.push(e), a && r.length > t) {
						let n = r[t], a = window.getComputedStyle(n);
						a && a.background ? e.style.background = a.background : i && (e.style.background = i);
					} else i && (e.style.background = i);
					let n = document.createElement("div");
					n.className = "scroll-page-sticky", e.appendChild(n), s = document.createElement("div"), s.className = "scroll-page-content", n.appendChild(s);
				}
				s.appendChild(e), e.classList.remove("past", "future"), e.removeAttribute("inert"), e.setAttribute("data-index-h", t), e.setAttribute("data-index-v", n), e.slideBackgroundElement && (e.slideBackgroundElement.remove("past", "future"), s.insertBefore(e.slideBackgroundElement, e)), c = e;
			};
			n.forEach((e, t) => {
				this.Reveal.isVerticalStack(e) ? e.querySelectorAll("section").forEach((e, n) => {
					l(e, t, n, true);
				}) : l(e, t, 0);
			}, this), this.createProgressBar(), t$1(this.Reveal.getRevealElement(), ".stack").forEach((e) => e.remove()), o.forEach((e) => s.appendChild(e)), this.Reveal.slideContent.layout(this.Reveal.getSlidesElement()), this.Reveal.layout(), this.Reveal.setState(e), this.activatedCallbacks.forEach((e) => e()), this.activatedCallbacks = [], this.restoreScrollPosition(), this.viewportElement.classList.remove("loading-scroll-mode"), this.viewportElement.addEventListener("scroll", this.onScroll, { passive: true });
		}
		deactivate() {
			if (!this.active) return;
			let e = this.Reveal.getState();
			this.active = false, this.viewportElement.removeEventListener("scroll", this.onScroll), this.viewportElement.classList.remove("reveal-scroll"), this.pendingScrollRaf && (cancelAnimationFrame(this.pendingScrollRaf), this.pendingScrollRaf = 0), this.removeProgressBar(), this.Reveal.getSlidesElement().innerHTML = this.slideHTMLBeforeActivation, this.Reveal.sync(), this.Reveal.setState(e), this.slideHTMLBeforeActivation = null;
		}
		toggle(e) {
			typeof e == "boolean" ? e ? this.activate() : this.deactivate() : this.isActive() ? this.deactivate() : this.activate();
		}
		isActive() {
			return this.active;
		}
		createProgressBar() {
			this.progressBar = document.createElement("div"), this.progressBar.className = "scrollbar", this.progressBarInner = document.createElement("div"), this.progressBarInner.className = "scrollbar-inner", this.progressBar.appendChild(this.progressBarInner), this.progressBarPlayhead = document.createElement("div"), this.progressBarPlayhead.className = "scrollbar-playhead", this.progressBarInner.appendChild(this.progressBarPlayhead), this.viewportElement.insertBefore(this.progressBar, this.viewportElement.firstChild);
			let e = (e) => {
				let t = (e.clientY - this.progressBarInner.getBoundingClientRect().top) / this.progressBarHeight;
				t = Math.max(Math.min(t, 1), 0), this.viewportElement.scrollTop = t * (this.viewportElement.scrollHeight - this.viewportElement.offsetHeight);
			}, t = (n) => {
				this.draggingProgressBar = false, this.showProgressBar(), document.removeEventListener("mousemove", e), document.removeEventListener("mouseup", t);
			};
			this.progressBarInner.addEventListener("mousedown", (n) => {
				n.preventDefault(), this.draggingProgressBar = true, document.addEventListener("mousemove", e), document.addEventListener("mouseup", t), e(n);
			});
		}
		removeProgressBar() {
			this.progressBar && (this.progressBar.remove(), this.progressBar = null), this.activeProgressBarPage = null, this.activeProgressBarTrigger = null;
		}
		layout() {
			this.isActive() && (this.syncPages(), this.syncScrollPosition());
		}
		syncPages() {
			let e = this.Reveal.getConfig(), t = this.Reveal.getComputedSlideSize(window.innerWidth, window.innerHeight), n = this.Reveal.getScale(), r = e.scrollLayout === "compact", i = this.viewportElement.offsetHeight, a = t.height * n, o = r ? a : i;
			this.scrollTriggerHeight = r ? a : i, this.viewportElement.style.setProperty("--page-height", o + "px"), this.viewportElement.style.scrollSnapType = typeof e.scrollSnap == "string" ? `y ${e.scrollSnap}` : "", this.slideTriggers = [];
			let s = Array.from(this.Reveal.getRevealElement().querySelectorAll(".scroll-page"));
			this.pages = s.map((n) => {
				let a = this.createPage({
					pageElement: n,
					slideElement: n.querySelector("section"),
					stickyElement: n.querySelector(".scroll-page-sticky"),
					contentElement: n.querySelector(".scroll-page-content"),
					backgroundElement: n.querySelector(".slide-background"),
					autoAnimateElements: n.querySelectorAll(".scroll-auto-animate-page"),
					autoAnimatePages: []
				});
				a.pageElement.style.setProperty("--slide-height", e.center === true ? "auto" : t.height + "px"), this.slideTriggers.push({
					page: a,
					activate: () => this.activatePage(a),
					deactivate: () => this.deactivatePage(a)
				}), this.createFragmentTriggersForPage(a), a.autoAnimateElements.length > 0 && this.createAutoAnimateTriggersForPage(a);
				let s = Math.max(a.scrollTriggers.length - 1, 0);
				s += a.autoAnimatePages.reduce((e, t) => e + Math.max(t.scrollTriggers.length - 1, 0), a.autoAnimatePages.length), a.pageElement.querySelectorAll(".scroll-snap-point").forEach((e) => e.remove());
				for (let e = 0; e < s + 1; e++) {
					let t = document.createElement("div");
					t.className = "scroll-snap-point", t.style.height = this.scrollTriggerHeight + "px", t.style.scrollSnapAlign = r ? "center" : "start", a.pageElement.appendChild(t), e === 0 && (t.style.marginTop = -this.scrollTriggerHeight + "px");
				}
				return r && a.scrollTriggers.length > 0 ? (a.pageHeight = i, a.pageElement.style.setProperty("--page-height", i + "px")) : (a.pageHeight = o, a.pageElement.style.removeProperty("--page-height")), a.scrollPadding = this.scrollTriggerHeight * s, a.totalHeight = a.pageHeight + a.scrollPadding, a.pageElement.style.setProperty("--page-scroll-padding", a.scrollPadding + "px"), s > 0 ? (a.stickyElement.style.position = "sticky", a.stickyElement.style.top = Math.max((i - a.pageHeight) / 2, 0) + "px") : (a.stickyElement.style.position = "relative", a.pageElement.style.scrollSnapAlign = a.pageHeight < i ? "center" : "start"), a;
			}), this.setTriggerRanges(), this.viewportElement.setAttribute("data-scrollbar", e.scrollProgress), e.scrollProgress && this.totalScrollTriggerCount > 1 ? (this.progressBar || this.createProgressBar(), this.syncProgressBar()) : this.removeProgressBar();
		}
		setTriggerRanges() {
			this.totalScrollTriggerCount = this.slideTriggers.reduce((e, t) => e + Math.max(t.page.scrollTriggers.length, 1), 0);
			let e = 0;
			this.slideTriggers.forEach((t, n) => {
				t.range = [e, e + Math.max(t.page.scrollTriggers.length, 1) / this.totalScrollTriggerCount];
				let r = (t.range[1] - t.range[0]) / t.page.scrollTriggers.length;
				t.page.scrollTriggers.forEach((t, n) => {
					t.range = [e + n * r, e + (n + 1) * r];
				}), e = t.range[1];
			}), this.slideTriggers[this.slideTriggers.length - 1].range[1] = 1;
		}
		createFragmentTriggersForPage(e, t) {
			t = t || e.slideElement;
			let n = this.Reveal.fragments.sort(t.querySelectorAll(".fragment"), true);
			return n.length && (e.fragments = this.Reveal.fragments.sort(t.querySelectorAll(".fragment:not(.disabled)")), e.scrollTriggers.push({ activate: () => {
				this.Reveal.fragments.update(-1, e.fragments, t);
			} }), n.forEach((n, r) => {
				e.scrollTriggers.push({ activate: () => {
					this.Reveal.fragments.update(r, e.fragments, t);
				} });
			})), e.scrollTriggers.length;
		}
		createAutoAnimateTriggersForPage(e) {
			e.autoAnimateElements.length > 0 && this.slideTriggers.push(...Array.from(e.autoAnimateElements).map((t, n) => {
				let r = this.createPage({
					slideElement: t.querySelector("section"),
					contentElement: t,
					backgroundElement: t.querySelector(".slide-background")
				});
				return this.createFragmentTriggersForPage(r, r.slideElement), e.autoAnimatePages.push(r), {
					page: r,
					activate: () => this.activatePage(r),
					deactivate: () => this.deactivatePage(r)
				};
			}));
		}
		createPage(e) {
			return e.scrollTriggers = [], e.indexh = parseInt(e.slideElement.getAttribute("data-index-h"), 10), e.indexv = parseInt(e.slideElement.getAttribute("data-index-v"), 10), e;
		}
		syncProgressBar() {
			this.progressBarInner.querySelectorAll(".scrollbar-slide").forEach((e) => e.remove()), this.activeProgressBarPage = null, this.activeProgressBarTrigger = null, this.getAllPages().forEach((e) => {
				e.progressBarSlide = null, e.scrollTriggers.forEach((e) => e.progressBarElement = null);
			});
			let e = this.viewportElement.scrollHeight, t = this.viewportElement.offsetHeight, n = t / e;
			this.progressBarHeight = this.progressBarInner.offsetHeight, this.playheadHeight = Math.max(n * this.progressBarHeight, A$1), this.progressBarScrollableHeight = this.progressBarHeight - this.playheadHeight;
			let r = t / e * this.progressBarHeight, i = Math.min(r / 8, se$1);
			this.progressBarPlayhead.style.height = this.playheadHeight - i + "px", r > ce$1 && this.slideTriggers.forEach((e) => {
				let { page: t } = e;
				t.progressBarSlide = document.createElement("div"), t.progressBarSlide.className = "scrollbar-slide", t.progressBarSlide.style.top = e.range[0] * this.progressBarHeight + "px", t.progressBarSlide.style.height = (e.range[1] - e.range[0]) * this.progressBarHeight - i + "px", t.progressBarSlide.classList.toggle("has-triggers", t.scrollTriggers.length > 0), this.progressBarInner.appendChild(t.progressBarSlide), t.scrollTriggers.forEach((n, r) => {
					let a = document.createElement("div");
					a.className = "scrollbar-trigger", a.style.top = (n.range[0] - e.range[0]) * this.progressBarHeight + "px", a.style.height = (n.range[1] - n.range[0]) * this.progressBarHeight - i + "px", t.progressBarSlide.appendChild(a), r === 0 && (a.style.display = "none"), n.progressBarElement = a;
				});
			});
		}
		syncScrollPosition() {
			let e = this.viewportElement.offsetHeight, t = e / this.viewportElement.scrollHeight, n = this.viewportElement.scrollTop, r = this.viewportElement.scrollHeight - e, i = Math.max(Math.min(n / r, 1), 0), a = Math.max(Math.min((n + e / 2) / this.viewportElement.scrollHeight, 1), 0), o, s = null;
			this.slideTriggers.forEach((e) => {
				let { page: n } = e, r = i >= e.range[0] - t * 2 && i <= e.range[1] + t * 2;
				r && !n.loaded ? (n.loaded = true, this.Reveal.slideContent.load(n.slideElement)) : !r && n.loaded && (n.loaded = false, this.Reveal.slideContent.unload(n.slideElement)), i >= e.range[0] && i <= e.range[1] ? (this.activateTrigger(e), o = e.page) : e.active && this.deactivateTrigger(e);
			}), o && o.scrollTriggers.forEach((e) => {
				a >= e.range[0] && a <= e.range[1] ? (this.activateTrigger(e), s = e) : e.active && this.deactivateTrigger(e);
			}), this.setProgressBarValue(n / (this.viewportElement.scrollHeight - e), o, s);
		}
		setProgressBarValue(e, t = null, n = null) {
			if (this.progressBar) {
				if (this.progressBarPlayhead.style.transform = `translateY(${e * this.progressBarScrollableHeight}px)`, this.activeProgressBarPage !== t) {
					var r, i;
					(r = this.activeProgressBarPage) == null || (r = r.progressBarSlide) == null || r.classList.remove("active"), t == null || (i = t.progressBarSlide) == null || i.classList.add("active"), this.activeProgressBarPage = t;
				}
				if (this.activeProgressBarTrigger !== n) {
					var a, o;
					(a = this.activeProgressBarTrigger) == null || (a = a.progressBarElement) == null || a.classList.remove("active"), n == null || (o = n.progressBarElement) == null || o.classList.add("active"), this.activeProgressBarTrigger = n;
				}
				this.showProgressBar();
			}
		}
		showProgressBar() {
			this.progressBar.classList.add("visible"), clearTimeout(this.hideProgressBarTimeout), this.Reveal.getConfig().scrollProgress === "auto" && !this.draggingProgressBar && (this.hideProgressBarTimeout = setTimeout(() => {
				this.progressBar && this.progressBar.classList.remove("visible");
			}, k$1));
		}
		prev() {
			this.viewportElement.scrollTop -= this.scrollTriggerHeight;
		}
		next() {
			this.viewportElement.scrollTop += this.scrollTriggerHeight;
		}
		scrollToSlide(e) {
			if (!this.active) this.activatedCallbacks.push(() => this.scrollToSlide(e));
			else {
				let t = this.getScrollTriggerBySlide(e);
				t && (this.viewportElement.scrollTop = t.range[0] * (this.viewportElement.scrollHeight - this.viewportElement.offsetHeight));
			}
		}
		storeScrollPosition() {
			clearTimeout(this.storeScrollPositionTimeout), this.storeScrollPositionTimeout = setTimeout(() => {
				sessionStorage.setItem("reveal-scroll-top", this.viewportElement.scrollTop), sessionStorage.setItem("reveal-scroll-origin", location.origin + location.pathname), this.storeScrollPositionTimeout = null;
			}, 50);
		}
		restoreScrollPosition() {
			let e = sessionStorage.getItem("reveal-scroll-top"), t = sessionStorage.getItem("reveal-scroll-origin");
			e && t === location.origin + location.pathname && (this.viewportElement.scrollTop = parseInt(e, 10));
		}
		activatePage(e) {
			if (!e.active) {
				e.active = true;
				let { slideElement: t, backgroundElement: n, contentElement: r, indexh: i, indexv: a } = e;
				r.style.display = "block", t.classList.add("present"), n && n.classList.add("present"), this.Reveal.setCurrentScrollPage(t, i, a), this.Reveal.backgrounds.bubbleSlideContrastClassToElement(t, this.viewportElement), Array.from(r.parentNode.querySelectorAll(".scroll-page-content")).forEach((e) => {
					e !== r && (e.style.display = "none");
				});
			}
		}
		deactivatePage(e) {
			e.active && (e.active = false, e.slideElement && e.slideElement.classList.remove("present"), e.backgroundElement && e.backgroundElement.classList.remove("present"));
		}
		activateTrigger(e) {
			e.active || (e.active = true, e.activate());
		}
		deactivateTrigger(e) {
			e.active && (e.active = false, e.deactivate && e.deactivate());
		}
		getSlideByIndices(e, t) {
			let n = this.getAllPages().find((n) => n.indexh === e && n.indexv === t);
			return n ? n.slideElement : null;
		}
		getScrollTriggerBySlide(e) {
			return this.slideTriggers.find((t) => t.page.slideElement === e);
		}
		getAllPages() {
			return this.pages.flatMap((e) => [e, ...e.autoAnimatePages || []]);
		}
		onScroll() {
			this.pendingScrollRaf || (this.pendingScrollRaf = requestAnimationFrame(() => {
				this.pendingScrollRaf = 0, this.syncScrollPosition(), this.storeScrollPosition();
			}));
		}
		get viewportElement() {
			return this.Reveal.getViewportElement();
		}
	};
	//#endregion
	//#region \0@oxc-project+runtime@0.146.0/helpers/esm/asyncToGenerator.js
	function j$1(e, t, n, r, i, a, o) {
		try {
			var s = e[a](o), c = s.value;
		} catch (e) {
			n(e);
			return;
		}
		s.done ? t(c) : Promise.resolve(c).then(r, i);
	}
	function M$1(e) {
		return function() {
			var t = this, n = arguments;
			return new Promise(function(r, i) {
				var a = e.apply(t, n);
				function o(e) {
					j$1(a, r, i, o, s, "next", e);
				}
				function s(e) {
					j$1(a, r, i, o, s, "throw", e);
				}
				o(void 0);
			});
		};
	}
	//#endregion
	//#region js/controllers/printview.js
	var ue$1 = class ue {
		constructor(e) {
			this.Reveal = e;
		}
		activate() {
			var e = this;
			return M$1(function* () {
				let n = e.Reveal.getConfig(), r = t$1(e.Reveal.getRevealElement(), C$1), i = n.slideNumber && /all|print/i.test(n.showSlideNumber), a = e.Reveal.getComputedSlideSize(window.innerWidth, window.innerHeight), o = Math.floor(a.width * (1 + n.margin)), s = Math.floor(a.height * (1 + n.margin)), c = a.width, u = a.height;
				yield new Promise(requestAnimationFrame), l$1("@page{size:" + o + "px " + s + "px; margin: 0px;}"), l$1(".reveal section>img, .reveal section>video, .reveal section>iframe{max-width: " + c + "px; max-height:" + u + "px}"), document.documentElement.classList.add("reveal-print", "print-pdf"), document.body.style.width = o + "px", document.body.style.height = s + "px";
				let d = e.Reveal.getViewportElement(), f;
				if (d) {
					let e = window.getComputedStyle(d);
					e && e.background && (f = e.background);
				}
				yield new Promise(requestAnimationFrame), e.Reveal.layoutSlideContents(c, u), yield new Promise(requestAnimationFrame);
				let p = r.map((e) => e.scrollHeight), m = [], h = r[0].parentNode, g = 1;
				r.forEach(function(e, r) {
					if (e.classList.contains("stack") === false) {
						let a = (o - c) / 2, l = (s - u) / 2, d = p[r], h = Math.max(Math.ceil(d / s), 1);
						h = Math.min(h, n.pdfMaxPagesPerSlide), (h === 1 && n.center || e.classList.contains("center")) && (l = Math.max((s - d) / 2, 0));
						let _ = document.createElement("div");
						if (m.push(_), _.className = "pdf-page", _.style.height = (s + n.pdfPageHeightOffset) * h + "px", f && (_.style.background = f), _.appendChild(e), e.style.left = a + "px", e.style.top = l + "px", e.style.width = c + "px", this.Reveal.slideContent.layout(e), e.slideBackgroundElement && _.insertBefore(e.slideBackgroundElement, e), n.showNotes) {
							let t = this.Reveal.getSlideNotes(e);
							if (t) {
								let e = typeof n.showNotes == "string" ? n.showNotes : "inline", r = document.createElement("div");
								r.classList.add("speaker-notes"), r.classList.add("speaker-notes-pdf"), r.setAttribute("data-layout", e), r.innerHTML = t, e === "separate-page" ? m.push(r) : (r.style.left = "8px", r.style.bottom = "8px", r.style.width = o - 16 + "px", _.appendChild(r));
							}
						}
						if (i) {
							let e = document.createElement("div");
							e.classList.add("slide-number"), e.classList.add("slide-number-pdf"), e.innerHTML = g++, _.appendChild(e);
						}
						if (n.pdfSeparateFragments) {
							let e = this.Reveal.fragments.sort(_.querySelectorAll(".fragment"), true), t;
							e.forEach(function(e, n) {
								t && t.forEach(function(e) {
									e.classList.remove("current-fragment");
								}), e.forEach(function(e) {
									e.classList.add("visible", "current-fragment");
								}, this);
								let r = _.cloneNode(true);
								if (i) {
									let e = r.querySelector(".slide-number-pdf"), t = n + 1;
									e.innerHTML += "." + t;
								}
								m.push(r), t = e;
							}, this), e.forEach(function(e) {
								e.forEach(function(e) {
									e.classList.remove("visible", "current-fragment");
								});
							});
						} else t$1(_, ".fragment:not(.fade-out)").forEach(function(e) {
							e.classList.add("visible");
						});
					}
				}, e), yield new Promise(requestAnimationFrame), m.forEach((e) => h.appendChild(e)), e.Reveal.slideContent.layout(e.Reveal.getSlidesElement()), e.Reveal.dispatchEvent({ type: "pdf-ready" }), d.classList.remove("loading-scroll-mode");
			})();
		}
		isActive() {
			return this.Reveal.getConfig().view === "print";
		}
	}, de$1 = class de {
		constructor(e) {
			this.Reveal = e;
		}
		configure(e, t) {
			e.fragments === false ? this.disable() : t.fragments === false && this.enable();
		}
		disable() {
			t$1(this.Reveal.getSlidesElement(), ".fragment").forEach((e) => {
				e.classList.add("visible"), e.classList.remove("current-fragment");
			});
		}
		enable() {
			t$1(this.Reveal.getSlidesElement(), ".fragment").forEach((e) => {
				e.classList.remove("visible"), e.classList.remove("current-fragment");
			});
		}
		availableRoutes() {
			let e = this.Reveal.getCurrentSlide();
			if (e && this.Reveal.getConfig().fragments) {
				let t = e.querySelectorAll(".fragment:not(.disabled)"), n = e.querySelectorAll(".fragment:not(.disabled):not(.visible)");
				return {
					prev: t.length - n.length > 0,
					next: !!n.length
				};
			}
			return {
				prev: false,
				next: false
			};
		}
		sort(e, t = false) {
			e = Array.from(e);
			let n = [], r = [], i = [];
			e.forEach((e) => {
				if (e.hasAttribute("data-fragment-index")) {
					let t = parseInt(e.getAttribute("data-fragment-index"), 10);
					n[t] || (n[t] = []), n[t].push(e);
				} else r.push([e]);
			}), n = n.concat(r);
			let a = 0;
			return n.forEach((e) => {
				e.forEach((e) => {
					i.push(e), e.setAttribute("data-fragment-index", a);
				}), a++;
			}), t === true ? n : i;
		}
		sortAll() {
			this.Reveal.getHorizontalSlides().forEach((e) => {
				let n = t$1(e, "section");
				n.forEach((e, t) => {
					this.sort(e.querySelectorAll(".fragment"));
				}, this), n.length === 0 && this.sort(e.querySelectorAll(".fragment"));
			});
		}
		update(e, t, n = this.Reveal.getCurrentSlide()) {
			let r = {
				shown: [],
				hidden: []
			};
			if (n && this.Reveal.getConfig().fragments && (t = t || this.sort(n.querySelectorAll(".fragment")), t.length)) {
				let i = 0;
				if (typeof e != "number") {
					let t = this.sort(n.querySelectorAll(".fragment.visible")).pop();
					t && (e = parseInt(t.getAttribute("data-fragment-index") || 0, 10));
				}
				Array.from(t).forEach((t, n) => {
					if (t.hasAttribute("data-fragment-index") && (n = parseInt(t.getAttribute("data-fragment-index"), 10)), i = Math.max(i, n), n <= e) {
						let i = t.classList.contains("visible");
						t.classList.add("visible"), t.classList.remove("current-fragment"), n === e && (this.Reveal.announceStatus(this.Reveal.getStatusText(t)), t.classList.add("current-fragment"), this.Reveal.slideContent.startEmbeddedContent(t)), i || (r.shown.push(t), this.Reveal.dispatchEvent({
							target: t,
							type: "visible",
							bubbles: false
						}));
					} else {
						let e = t.classList.contains("visible");
						t.classList.remove("visible"), t.classList.remove("current-fragment"), e && (this.Reveal.slideContent.stopEmbeddedContent(t), r.hidden.push(t), this.Reveal.dispatchEvent({
							target: t,
							type: "hidden",
							bubbles: false
						}));
					}
				}), e = typeof e == "number" ? e : -1, e = Math.max(Math.min(e, i), -1), n.setAttribute("data-fragment", e);
			}
			return r.hidden.length && this.Reveal.dispatchEvent({
				type: "fragmenthidden",
				data: {
					fragment: r.hidden[0],
					fragments: r.hidden
				}
			}), r.shown.length && this.Reveal.dispatchEvent({
				type: "fragmentshown",
				data: {
					fragment: r.shown[0],
					fragments: r.shown
				}
			}), r;
		}
		sync(e = this.Reveal.getCurrentSlide()) {
			return this.sort(e.querySelectorAll(".fragment"));
		}
		goto(e, t = 0) {
			let n = this.Reveal.getCurrentSlide();
			if (n && this.Reveal.getConfig().fragments) {
				let r = this.sort(n.querySelectorAll(".fragment:not(.disabled)"));
				if (r.length) {
					if (typeof e != "number") {
						let t = this.sort(n.querySelectorAll(".fragment:not(.disabled).visible")).pop();
						e = t ? parseInt(t.getAttribute("data-fragment-index") || 0, 10) : -1;
					}
					e += t;
					let i = this.update(e, r);
					return this.Reveal.controls.update(), this.Reveal.progress.update(), this.Reveal.getConfig().fragmentInURL && this.Reveal.location.writeURL(), !!(i.shown.length || i.hidden.length);
				}
			}
			return false;
		}
		next() {
			return this.goto(null, 1);
		}
		prev() {
			return this.goto(null, -1);
		}
	}, fe$1 = class fe {
		constructor(e) {
			this.Reveal = e, this.active = false, this.onSlideClicked = this.onSlideClicked.bind(this);
		}
		activate() {
			if (this.Reveal.getConfig().overview && !this.Reveal.isScrollView() && !this.isActive()) {
				this.active = true, this.Reveal.getRevealElement().classList.add("overview"), this.Reveal.cancelAutoSlide(), this.Reveal.getSlidesElement().appendChild(this.Reveal.getBackgroundsElement()), t$1(this.Reveal.getRevealElement(), C$1).forEach((e) => {
					e.classList.contains("stack") || e.addEventListener("click", this.onSlideClicked, true);
				});
				let e = this.Reveal.getComputedSlideSize();
				this.overviewSlideWidth = e.width + 70, this.overviewSlideHeight = e.height + 70, this.Reveal.getConfig().rtl && (this.overviewSlideWidth = -this.overviewSlideWidth), this.Reveal.updateSlidesVisibility(), this.layout(), this.update(), this.Reveal.layout();
				let n = this.Reveal.getIndices();
				this.Reveal.dispatchEvent({
					type: "overviewshown",
					data: {
						indexh: n.h,
						indexv: n.v,
						currentSlide: this.Reveal.getCurrentSlide()
					}
				});
			}
		}
		layout() {
			this.Reveal.getHorizontalSlides().forEach((e, n) => {
				e.setAttribute("data-index-h", n), i$1(e, "translate3d(" + n * this.overviewSlideWidth + "px, 0, 0)"), e.classList.contains("stack") && t$1(e, "section").forEach((e, t) => {
					e.setAttribute("data-index-h", n), e.setAttribute("data-index-v", t), i$1(e, "translate3d(0, " + t * this.overviewSlideHeight + "px, 0)");
				});
			}), Array.from(this.Reveal.getBackgroundsElement().childNodes).forEach((e, n) => {
				i$1(e, "translate3d(" + n * this.overviewSlideWidth + "px, 0, 0)"), t$1(e, ".slide-background").forEach((e, t) => {
					i$1(e, "translate3d(0, " + t * this.overviewSlideHeight + "px, 0)");
				});
			});
		}
		update() {
			let e = Math.min(window.innerWidth, window.innerHeight), t = Math.max(e / 5, 150) / e, n = this.Reveal.getIndices();
			this.Reveal.transformSlides({ overview: [
				"scale(" + t + ")",
				"translateX(" + -n.h * this.overviewSlideWidth + "px)",
				"translateY(" + -n.v * this.overviewSlideHeight + "px)"
			].join(" ") });
		}
		deactivate() {
			if (this.Reveal.getConfig().overview) {
				this.active = false, this.Reveal.getRevealElement().classList.remove("overview"), this.Reveal.getRevealElement().classList.add("overview-deactivating"), setTimeout(() => {
					this.Reveal.getRevealElement().classList.remove("overview-deactivating");
				}, 1), this.Reveal.getRevealElement().appendChild(this.Reveal.getBackgroundsElement()), t$1(this.Reveal.getRevealElement(), C$1).forEach((e) => {
					i$1(e, ""), e.removeEventListener("click", this.onSlideClicked, true);
				}), t$1(this.Reveal.getBackgroundsElement(), ".slide-background").forEach((e) => {
					i$1(e, "");
				}), this.Reveal.transformSlides({ overview: "" });
				let e = this.Reveal.getIndices();
				this.Reveal.slide(e.h, e.v), this.Reveal.layout(), this.Reveal.cueAutoSlide(), this.Reveal.dispatchEvent({
					type: "overviewhidden",
					data: {
						indexh: e.h,
						indexv: e.v,
						currentSlide: this.Reveal.getCurrentSlide()
					}
				});
			}
		}
		toggle(e) {
			typeof e == "boolean" ? e ? this.activate() : this.deactivate() : this.isActive() ? this.deactivate() : this.activate();
		}
		isActive() {
			return this.active;
		}
		onSlideClicked(e) {
			if (this.isActive()) {
				e.preventDefault();
				let t = e.target;
				for (; t && !t.nodeName.match(/section/gi);) t = t.parentNode;
				if (t && !t.classList.contains("disabled") && (this.deactivate(), t.nodeName.match(/section/gi))) {
					let e = parseInt(t.getAttribute("data-index-h"), 10), n = parseInt(t.getAttribute("data-index-v"), 10);
					this.Reveal.slide(e, n);
				}
			}
		}
	}, pe$1 = class pe {
		constructor(e) {
			this.Reveal = e, this.shortcuts = {}, this.bindings = {}, this.onDocumentKeyDown = this.onDocumentKeyDown.bind(this);
		}
		configure(e, t) {
			e.navigationMode === "linear" ? (this.shortcuts["&#8594;  ,  &#8595;  ,  SPACE  ,  N  ,  L  ,  J"] = "Next slide", this.shortcuts["&#8592;  ,  &#8593;  ,  P  ,  H  ,  K"] = "Previous slide") : (this.shortcuts["N  ,  SPACE"] = "Next slide", this.shortcuts["P  ,  Shift SPACE"] = "Previous slide", this.shortcuts["&#8592;  ,  H"] = "Navigate left", this.shortcuts["&#8594;  ,  L"] = "Navigate right", this.shortcuts["&#8593;  ,  K"] = "Navigate up", this.shortcuts["&#8595;  ,  J"] = "Navigate down"), this.shortcuts["Alt + &#8592;/&#8593/&#8594;/&#8595;"] = "Navigate without fragments", this.shortcuts["Shift + &#8592;/&#8593/&#8594;/&#8595;"] = "Jump to first/last slide", this.shortcuts["B  ,  ."] = "Pause", this.shortcuts.F = "Fullscreen", this.shortcuts.G = "Jump to slide", this.shortcuts["ESC, O"] = "Slide overview";
		}
		bind() {
			document.addEventListener("keydown", this.onDocumentKeyDown, false);
		}
		unbind() {
			document.removeEventListener("keydown", this.onDocumentKeyDown, false);
		}
		addKeyBinding(e, t) {
			typeof e == "object" && e.keyCode ? this.bindings[e.keyCode] = {
				callback: t,
				key: e.key,
				description: e.description
			} : this.bindings[e] = {
				callback: t,
				key: null,
				description: null
			};
		}
		removeKeyBinding(e) {
			delete this.bindings[e];
		}
		triggerKey(e) {
			this.onDocumentKeyDown({ keyCode: e });
		}
		registerKeyboardShortcut(e, t) {
			this.shortcuts[e] = t;
		}
		getShortcuts() {
			return this.shortcuts;
		}
		getBindings() {
			return this.bindings;
		}
		onDocumentKeyDown(e) {
			let t = this.Reveal.getConfig();
			if (typeof t.keyboardCondition == "function" && t.keyboardCondition(e) === false || t.keyboardCondition === "focused" && !this.Reveal.isFocused()) return true;
			let n = e.keyCode, r = !this.Reveal.isAutoSliding();
			this.Reveal.onUserInput(e);
			let i = document.activeElement && document.activeElement.isContentEditable === true, a = document.activeElement && document.activeElement.tagName && /input|textarea/i.test(document.activeElement.tagName), o = document.activeElement && document.activeElement.className && /speaker-notes/i.test(document.activeElement.className), c = !([
				32,
				37,
				38,
				39,
				40,
				63,
				78,
				80,
				191
			].indexOf(e.keyCode) !== -1 && e.shiftKey || e.altKey) && (e.shiftKey || e.altKey || e.ctrlKey || e.metaKey);
			if (i || a || o || c) return;
			let l = [
				66,
				86,
				190,
				191,
				112
			], u;
			if (typeof t.keyboard == "object") for (u in t.keyboard) t.keyboard[u] === "togglePause" && l.push(parseInt(u, 10));
			if (this.Reveal.isOverlayOpen() && ![
				"Escape",
				"f",
				"c",
				"b",
				"."
			].includes(e.key) || this.Reveal.isPaused() && l.indexOf(n) === -1) return false;
			let d = t.navigationMode === "linear" || !this.Reveal.hasHorizontalSlides() || !this.Reveal.hasVerticalSlides(), f = false;
			if (typeof t.keyboard == "object") {
				for (u in t.keyboard) if (parseInt(u, 10) === n) {
					let n = t.keyboard[u];
					typeof n == "function" ? n.apply(null, [e]) : typeof n == "string" && typeof this.Reveal[n] == "function" && this.Reveal[n].call(), f = true;
				}
			}
			if (f === false) {
				for (u in this.bindings) if (parseInt(u, 10) === n) {
					let t = this.bindings[u].callback;
					typeof t == "function" ? t.apply(null, [e]) : typeof t == "string" && typeof this.Reveal[t] == "function" && this.Reveal[t].call(), f = true;
				}
			}
			f === false && (f = true, n === 80 || n === 33 ? this.Reveal.prev({ skipFragments: e.altKey }) : n === 78 || n === 34 ? this.Reveal.next({ skipFragments: e.altKey }) : n === 72 || n === 37 ? e.shiftKey ? this.Reveal.slide(0) : !this.Reveal.overview.isActive() && d ? t.rtl ? this.Reveal.next({ skipFragments: e.altKey }) : this.Reveal.prev({ skipFragments: e.altKey }) : this.Reveal.left({ skipFragments: e.altKey }) : n === 76 || n === 39 ? e.shiftKey ? this.Reveal.slide(this.Reveal.getHorizontalSlides().length - 1) : !this.Reveal.overview.isActive() && d ? t.rtl ? this.Reveal.prev({ skipFragments: e.altKey }) : this.Reveal.next({ skipFragments: e.altKey }) : this.Reveal.right({ skipFragments: e.altKey }) : n === 75 || n === 38 ? e.shiftKey ? this.Reveal.slide(void 0, 0) : !this.Reveal.overview.isActive() && d ? this.Reveal.prev({ skipFragments: e.altKey }) : this.Reveal.up({ skipFragments: e.altKey }) : n === 74 || n === 40 ? e.shiftKey ? this.Reveal.slide(void 0, Number.MAX_VALUE) : !this.Reveal.overview.isActive() && d ? this.Reveal.next({ skipFragments: e.altKey }) : this.Reveal.down({ skipFragments: e.altKey }) : n === 36 ? this.Reveal.slide(0) : n === 35 ? this.Reveal.slide(this.Reveal.getHorizontalSlides().length - 1) : n === 32 ? (this.Reveal.overview.isActive() && this.Reveal.overview.deactivate(), e.shiftKey ? this.Reveal.prev({ skipFragments: e.altKey }) : this.Reveal.next({ skipFragments: e.altKey })) : [
				58,
				59,
				66,
				86,
				190
			].includes(n) || n === 191 && !e.shiftKey ? this.Reveal.togglePause() : n === 70 ? s$1(t.embedded ? this.Reveal.getViewportElement() : document.documentElement) : n === 65 ? t.autoSlideStoppable && this.Reveal.toggleAutoSlide(r) : n === 71 ? t.jumpToSlide && this.Reveal.toggleJumpToSlide() : n === 67 && this.Reveal.isOverlayOpen() ? this.Reveal.closeOverlay() : (n === 63 || n === 191) && e.shiftKey || n === 112 ? this.Reveal.toggleHelp() : f = false), f ? e.preventDefault && e.preventDefault() : n === 27 || n === 79 ? (this.Reveal.closeOverlay() === false && this.Reveal.overview.toggle(), e.preventDefault && e.preventDefault()) : n === 13 && this.Reveal.overview.isActive() && (this.Reveal.overview.deactivate(), e.preventDefault && e.preventDefault()), this.Reveal.cueAutoSlide();
		}
	};
	//#endregion
	//#region \0@oxc-project+runtime@0.146.0/helpers/esm/objectSpread2.js
	function N$1(e, t) {
		var n = Object.keys(e);
		if (Object.getOwnPropertySymbols) {
			var r = Object.getOwnPropertySymbols(e);
			t && (r = r.filter(function(t) {
				return Object.getOwnPropertyDescriptor(e, t).enumerable;
			})), n.push.apply(n, r);
		}
		return n;
	}
	function P$1(e) {
		for (var t = 1; t < arguments.length; t++) {
			var n = arguments[t] == null ? {} : arguments[t];
			t % 2 ? N$1(Object(n), true).forEach(function(t) {
				S$1(e, t, n[t]);
			}) : Object.getOwnPropertyDescriptors ? Object.defineProperties(e, Object.getOwnPropertyDescriptors(n)) : N$1(Object(n)).forEach(function(t) {
				Object.defineProperty(e, t, Object.getOwnPropertyDescriptor(n, t));
			});
		}
		return e;
	}
	//#endregion
	//#region js/controllers/location.js
	var me$1 = class me {
		constructor(e) {
			S$1(this, "MAX_REPLACE_STATE_FREQUENCY", 1e3), this.Reveal = e, this.writeURLTimeout = 0, this.replaceStateTimestamp = 0, this.onWindowHashChange = this.onWindowHashChange.bind(this);
		}
		bind() {
			window.addEventListener("hashchange", this.onWindowHashChange, false);
		}
		unbind() {
			window.removeEventListener("hashchange", this.onWindowHashChange, false);
		}
		getIndicesFromHash(e = window.location.hash, t = {}) {
			let n = e.replace(/^#\/?/, ""), r = n.split("/");
			if (!/^[0-9]*$/.test(r[0]) && n.length) {
				let e, t;
				/\/[-\d]+$/g.test(n) && (t = parseInt(n.split("/").pop(), 10), t = isNaN(t) ? void 0 : t, n = n.split("/").shift());
				try {
					let t = decodeURIComponent(n);
					e = (document.getElementById(t) || document.querySelector(`[data-id="${t}"]`)).closest(".slides section");
				} catch (e) {}
				if (e) return P$1(P$1({}, this.Reveal.getIndices(e)), {}, { f: t });
			} else {
				let e = this.Reveal.getConfig(), n = e.hashOneBasedIndex || t.oneBasedIndex ? 1 : 0, i = parseInt(r[0], 10) - n || 0, a = parseInt(r[1], 10) - n || 0, o;
				return e.fragmentInURL && (o = parseInt(r[2], 10), isNaN(o) && (o = void 0)), {
					h: i,
					v: a,
					f: o
				};
			}
			return null;
		}
		readURL() {
			let e = this.Reveal.getIndices(), t = this.getIndicesFromHash();
			t ? (t.h !== e.h || t.v !== e.v || t.f !== void 0) && this.Reveal.slide(t.h, t.v, t.f) : this.Reveal.slide(e.h || 0, e.v || 0);
		}
		writeURL(e) {
			let t = this.Reveal.getConfig(), n = this.Reveal.getCurrentSlide();
			if (clearTimeout(this.writeURLTimeout), typeof e == "number") this.writeURLTimeout = setTimeout(this.writeURL, e);
			else if (n) {
				let e = this.getHash();
				t.history ? window.location.hash = e : t.hash && (e === "/" ? this.debouncedReplaceState(window.location.pathname + window.location.search) : this.debouncedReplaceState("#" + e));
			}
		}
		replaceState(e) {
			window.history.replaceState(null, null, e), this.replaceStateTimestamp = Date.now();
		}
		debouncedReplaceState(e) {
			clearTimeout(this.replaceStateTimeout), Date.now() - this.replaceStateTimestamp > this.MAX_REPLACE_STATE_FREQUENCY ? this.replaceState(e) : this.replaceStateTimeout = setTimeout(() => this.replaceState(e), this.MAX_REPLACE_STATE_FREQUENCY);
		}
		getHash(e) {
			let t = "/", n = e || this.Reveal.getCurrentSlide(), r = n ? n.getAttribute("id") : null;
			r && (r = encodeURIComponent(r));
			let i = this.Reveal.getIndices(e);
			if (this.Reveal.getConfig().fragmentInURL || (i.f = void 0), typeof r == "string" && r.length) t = "/" + r, i.f >= 0 && (t += "/" + i.f);
			else {
				let e = +!!this.Reveal.getConfig().hashOneBasedIndex;
				(i.h > 0 || i.v > 0 || i.f >= 0) && (t += i.h + e), (i.v > 0 || i.f >= 0) && (t += "/" + (i.v + e)), i.f >= 0 && (t += "/" + i.f);
			}
			return t;
		}
		onWindowHashChange(e) {
			this.readURL();
		}
	}, he$1 = class he {
		constructor(e) {
			this.Reveal = e, this.onNavigateLeftClicked = this.onNavigateLeftClicked.bind(this), this.onNavigateRightClicked = this.onNavigateRightClicked.bind(this), this.onNavigateUpClicked = this.onNavigateUpClicked.bind(this), this.onNavigateDownClicked = this.onNavigateDownClicked.bind(this), this.onNavigatePrevClicked = this.onNavigatePrevClicked.bind(this), this.onNavigateNextClicked = this.onNavigateNextClicked.bind(this), this.onEnterFullscreen = this.onEnterFullscreen.bind(this);
		}
		render() {
			let e = this.Reveal.getConfig().rtl, n = this.Reveal.getRevealElement();
			this.element = document.createElement("aside"), this.element.className = "controls", this.element.innerHTML = `<button class="navigate-left" aria-label="${e ? "next slide" : "previous slide"}"><div class="controls-arrow"></div></button>
			<button class="navigate-right" aria-label="${e ? "previous slide" : "next slide"}"><div class="controls-arrow"></div></button>
			<button class="navigate-up" aria-label="above slide"><div class="controls-arrow"></div></button>
			<button class="navigate-down" aria-label="below slide"><div class="controls-arrow"></div></button>`, this.Reveal.getRevealElement().appendChild(this.element), this.controlsLeft = t$1(n, ".navigate-left"), this.controlsRight = t$1(n, ".navigate-right"), this.controlsUp = t$1(n, ".navigate-up"), this.controlsDown = t$1(n, ".navigate-down"), this.controlsPrev = t$1(n, ".navigate-prev"), this.controlsNext = t$1(n, ".navigate-next"), this.controlsFullscreen = t$1(n, ".enter-fullscreen"), this.controlsRightArrow = this.element.querySelector(".navigate-right"), this.controlsLeftArrow = this.element.querySelector(".navigate-left"), this.controlsDownArrow = this.element.querySelector(".navigate-down");
		}
		configure(e, t) {
			let n = e.controls === "speaker" || e.controls === "speaker-only";
			this.element.style.display = e.controls && (!n || this.Reveal.isSpeakerNotes()) ? "block" : "none", this.element.setAttribute("data-controls-layout", e.controlsLayout), this.element.setAttribute("data-controls-back-arrows", e.controlsBackArrows);
		}
		bind() {
			let e = ["touchstart", "click"];
			_$1 && (e = ["touchend"]), e.forEach((e) => {
				this.controlsLeft.forEach((t) => t.addEventListener(e, this.onNavigateLeftClicked, false)), this.controlsRight.forEach((t) => t.addEventListener(e, this.onNavigateRightClicked, false)), this.controlsUp.forEach((t) => t.addEventListener(e, this.onNavigateUpClicked, false)), this.controlsDown.forEach((t) => t.addEventListener(e, this.onNavigateDownClicked, false)), this.controlsPrev.forEach((t) => t.addEventListener(e, this.onNavigatePrevClicked, false)), this.controlsNext.forEach((t) => t.addEventListener(e, this.onNavigateNextClicked, false)), this.controlsFullscreen.forEach((t) => t.addEventListener(e, this.onEnterFullscreen, false));
			});
		}
		unbind() {
			[
				"touchstart",
				"touchend",
				"click"
			].forEach((e) => {
				this.controlsLeft.forEach((t) => t.removeEventListener(e, this.onNavigateLeftClicked, false)), this.controlsRight.forEach((t) => t.removeEventListener(e, this.onNavigateRightClicked, false)), this.controlsUp.forEach((t) => t.removeEventListener(e, this.onNavigateUpClicked, false)), this.controlsDown.forEach((t) => t.removeEventListener(e, this.onNavigateDownClicked, false)), this.controlsPrev.forEach((t) => t.removeEventListener(e, this.onNavigatePrevClicked, false)), this.controlsNext.forEach((t) => t.removeEventListener(e, this.onNavigateNextClicked, false)), this.controlsFullscreen.forEach((t) => t.removeEventListener(e, this.onEnterFullscreen, false));
			});
		}
		update() {
			let e = this.Reveal.availableRoutes();
			[
				...this.controlsLeft,
				...this.controlsRight,
				...this.controlsUp,
				...this.controlsDown,
				...this.controlsPrev,
				...this.controlsNext
			].forEach((e) => {
				e.classList.remove("enabled", "fragmented"), e.setAttribute("disabled", "disabled");
			}), e.left && this.controlsLeft.forEach((e) => {
				e.classList.add("enabled"), e.removeAttribute("disabled");
			}), e.right && this.controlsRight.forEach((e) => {
				e.classList.add("enabled"), e.removeAttribute("disabled");
			}), e.up && this.controlsUp.forEach((e) => {
				e.classList.add("enabled"), e.removeAttribute("disabled");
			}), e.down && this.controlsDown.forEach((e) => {
				e.classList.add("enabled"), e.removeAttribute("disabled");
			}), (e.left || e.up) && this.controlsPrev.forEach((e) => {
				e.classList.add("enabled"), e.removeAttribute("disabled");
			}), (e.right || e.down) && this.controlsNext.forEach((e) => {
				e.classList.add("enabled"), e.removeAttribute("disabled");
			});
			let t = this.Reveal.getCurrentSlide();
			if (t) {
				let e = this.Reveal.fragments.availableRoutes();
				e.prev && this.controlsPrev.forEach((e) => {
					e.classList.add("fragmented", "enabled"), e.removeAttribute("disabled");
				}), e.next && this.controlsNext.forEach((e) => {
					e.classList.add("fragmented", "enabled"), e.removeAttribute("disabled");
				});
				let n = this.Reveal.isVerticalSlide(t), r = n && t.parentElement && t.parentElement.querySelectorAll(":scope > section").length > 1;
				n && r ? (e.prev && this.controlsUp.forEach((e) => {
					e.classList.add("fragmented", "enabled"), e.removeAttribute("disabled");
				}), e.next && this.controlsDown.forEach((e) => {
					e.classList.add("fragmented", "enabled"), e.removeAttribute("disabled");
				})) : (e.prev && this.controlsLeft.forEach((e) => {
					e.classList.add("fragmented", "enabled"), e.removeAttribute("disabled");
				}), e.next && this.controlsRight.forEach((e) => {
					e.classList.add("fragmented", "enabled"), e.removeAttribute("disabled");
				}));
			}
			if (this.Reveal.getConfig().controlsTutorial) {
				let t = this.Reveal.getIndices();
				!this.Reveal.hasNavigatedVertically() && e.down ? this.controlsDownArrow.classList.add("highlight") : (this.controlsDownArrow.classList.remove("highlight"), this.Reveal.getConfig().rtl ? !this.Reveal.hasNavigatedHorizontally() && e.left && t.v === 0 ? this.controlsLeftArrow.classList.add("highlight") : this.controlsLeftArrow.classList.remove("highlight") : !this.Reveal.hasNavigatedHorizontally() && e.right && t.v === 0 ? this.controlsRightArrow.classList.add("highlight") : this.controlsRightArrow.classList.remove("highlight"));
			}
		}
		destroy() {
			this.unbind(), this.element.remove();
		}
		onNavigateLeftClicked(e) {
			e.preventDefault(), this.Reveal.onUserInput(), this.Reveal.getConfig().navigationMode === "linear" ? this.Reveal.prev() : this.Reveal.left();
		}
		onNavigateRightClicked(e) {
			e.preventDefault(), this.Reveal.onUserInput(), this.Reveal.getConfig().navigationMode === "linear" ? this.Reveal.next() : this.Reveal.right();
		}
		onNavigateUpClicked(e) {
			e.preventDefault(), this.Reveal.onUserInput(), this.Reveal.up();
		}
		onNavigateDownClicked(e) {
			e.preventDefault(), this.Reveal.onUserInput(), this.Reveal.down();
		}
		onNavigatePrevClicked(e) {
			e.preventDefault(), this.Reveal.onUserInput(), this.Reveal.prev();
		}
		onNavigateNextClicked(e) {
			e.preventDefault(), this.Reveal.onUserInput(), this.Reveal.next();
		}
		onEnterFullscreen(e) {
			let t = this.Reveal.getConfig(), n = this.Reveal.getViewportElement();
			s$1(t.embedded ? n : n.parentElement);
		}
	}, ge$1 = class ge {
		constructor(e) {
			this.Reveal = e, this.onProgressClicked = this.onProgressClicked.bind(this);
		}
		render() {
			this.element = document.createElement("div"), this.element.className = "progress", this.Reveal.getRevealElement().appendChild(this.element), this.bar = document.createElement("span"), this.element.appendChild(this.bar);
		}
		configure(e, t) {
			this.element.style.display = e.progress ? "block" : "none";
		}
		bind() {
			this.Reveal.getConfig().progress && this.element && this.element.addEventListener("click", this.onProgressClicked, false);
		}
		unbind() {
			this.Reveal.getConfig().progress && this.element && this.element.removeEventListener("click", this.onProgressClicked, false);
		}
		update() {
			if (this.Reveal.getConfig().progress && this.bar) {
				let e = this.Reveal.getProgress();
				this.Reveal.getTotalSlides() < 2 && (e = 0), this.bar.style.transform = "scaleX(" + e + ")";
			}
		}
		getMaxWidth() {
			return this.Reveal.getRevealElement().offsetWidth;
		}
		onProgressClicked(e) {
			this.Reveal.onUserInput(e), e.preventDefault();
			let t = this.Reveal.getSlides(), n = t.length, r = Math.floor(e.clientX / this.getMaxWidth() * n);
			this.Reveal.getConfig().rtl && (r = n - r);
			let i = this.Reveal.getIndices(t[r]);
			this.Reveal.slide(i.h, i.v);
		}
		destroy() {
			this.element.remove();
		}
	}, _e$1 = class _e {
		constructor(e) {
			this.Reveal = e, this.lastMouseWheelStep = 0, this.cursorHidden = false, this.cursorInactiveTimeout = 0, this.onDocumentCursorActive = this.onDocumentCursorActive.bind(this), this.onDocumentMouseScroll = this.onDocumentMouseScroll.bind(this);
		}
		configure(e, t) {
			e.mouseWheel ? document.addEventListener("wheel", this.onDocumentMouseScroll, false) : document.removeEventListener("wheel", this.onDocumentMouseScroll, false), e.hideInactiveCursor ? (document.addEventListener("mousemove", this.onDocumentCursorActive, false), document.addEventListener("mousedown", this.onDocumentCursorActive, false)) : (this.showCursor(), document.removeEventListener("mousemove", this.onDocumentCursorActive, false), document.removeEventListener("mousedown", this.onDocumentCursorActive, false));
		}
		showCursor() {
			this.cursorHidden && (this.cursorHidden = false, this.Reveal.getRevealElement().style.cursor = "");
		}
		hideCursor() {
			this.cursorHidden === false && (this.cursorHidden = true, this.Reveal.getRevealElement().style.cursor = "none");
		}
		destroy() {
			this.showCursor(), document.removeEventListener("wheel", this.onDocumentMouseScroll, false), document.removeEventListener("mousemove", this.onDocumentCursorActive, false), document.removeEventListener("mousedown", this.onDocumentCursorActive, false);
		}
		onDocumentCursorActive(e) {
			this.showCursor(), clearTimeout(this.cursorInactiveTimeout), this.cursorInactiveTimeout = setTimeout(this.hideCursor.bind(this), this.Reveal.getConfig().hideCursorTime);
		}
		onDocumentMouseScroll(e) {
			if (Date.now() - this.lastMouseWheelStep > 1e3) {
				this.lastMouseWheelStep = Date.now();
				let t = e.detail || -e.wheelDelta;
				t > 0 ? this.Reveal.next() : t < 0 && this.Reveal.prev();
			}
		}
	}, ve$1 = (e, t) => {
		let n = document.createElement("script");
		n.type = "text/javascript", n.async = false, n.defer = false, n.src = e, typeof t == "function" && (n.onload = (e) => {
			e.type === "load" && (n.onload = n.onerror = null, t());
		}, n.onerror = (e) => {
			n.onload = n.onerror = null, t(/* @__PURE__ */ Error("Failed loading script: " + n.src + "\n" + e));
		});
		let r = document.querySelector("head");
		r && r.insertBefore(n, r.lastChild);
	}, ye$1 = class ye {
		constructor(e) {
			this.Reveal = e, this.state = "idle", this.registeredPlugins = {}, this.asyncDependencies = [];
		}
		load(e, t) {
			return this.state = "loading", e.forEach(this.registerPlugin.bind(this)), new Promise((e) => {
				let n = [], r = 0;
				if (t.forEach((e) => {
					(!e.condition || e.condition()) && (e.async ? this.asyncDependencies.push(e) : n.push(e));
				}), n.length) {
					r = n.length;
					let t = (t) => {
						t && typeof t.callback == "function" && t.callback(), --r === 0 && this.initPlugins().then(e);
					};
					n.forEach((e) => {
						typeof e.id == "string" ? (this.registerPlugin(e), t(e)) : typeof e.src == "string" ? ve$1(e.src, () => t(e)) : (console.warn("Unrecognized plugin format", e), t());
					});
				} else this.initPlugins().then(e);
			});
		}
		initPlugins() {
			return new Promise((e) => {
				let t = Object.values(this.registeredPlugins), n = t.length;
				if (n === 0) this.loadAsync().then(e);
				else {
					let r, i = () => {
						--n === 0 ? this.loadAsync().then(e) : r();
					}, a = 0;
					r = () => {
						let e = t[a++];
						if (typeof e.init == "function") {
							let t = e.init(this.Reveal);
							t && typeof t.then == "function" ? t.then(i) : i();
						} else i();
					}, r();
				}
			});
		}
		loadAsync() {
			return this.state = "loaded", this.asyncDependencies.length && this.asyncDependencies.forEach((e) => {
				ve$1(e.src, e.callback);
			}), Promise.resolve();
		}
		registerPlugin(e) {
			arguments.length === 2 && typeof arguments[0] == "string" ? (e = arguments[1], e.id = arguments[0]) : typeof e == "function" && (e = e());
			let t = e.id;
			typeof t == "string" ? this.registeredPlugins[t] === void 0 ? (this.registeredPlugins[t] = e, this.state === "loaded" && typeof e.init == "function" && e.init(this.Reveal)) : console.warn("reveal.js: \"" + t + "\" plugin has already been registered") : console.warn("Unrecognized plugin format; can't find plugin.id", e);
		}
		hasPlugin(e) {
			return !!this.registeredPlugins[e];
		}
		getPlugin(e) {
			return this.registeredPlugins[e];
		}
		getRegisteredPlugins() {
			return this.registeredPlugins;
		}
		destroy() {
			Object.values(this.registeredPlugins).forEach((e) => {
				typeof e.destroy == "function" && e.destroy();
			}), this.registeredPlugins = {}, this.asyncDependencies = [];
		}
	}, be$1 = class be {
		constructor(e) {
			this.Reveal = e, this.onSlidesClicked = this.onSlidesClicked.bind(this), this.iframeTriggerSelector = null, this.mediaTriggerSelector = "[data-preview-image], [data-preview-video]", this.stateProps = [
				"previewIframe",
				"previewImage",
				"previewVideo",
				"previewFit"
			], this.state = {};
		}
		update() {
			this.iframeTriggerSelector = this.Reveal.getConfig().previewLinks ? "a[href]:not([data-preview-link=false]), [data-preview-link]:not(a):not([data-preview-link=false])" : "[data-preview-link]:not([data-preview-link=false])";
			let e = this.Reveal.getSlidesElement().querySelectorAll(this.iframeTriggerSelector).length > 0, t = this.Reveal.getSlidesElement().querySelectorAll(this.mediaTriggerSelector).length > 0;
			e || t ? this.Reveal.getSlidesElement().addEventListener("click", this.onSlidesClicked, false) : this.Reveal.getSlidesElement().removeEventListener("click", this.onSlidesClicked, false);
		}
		createOverlay(e) {
			this.dom = document.createElement("div"), this.dom.classList.add("r-overlay"), this.dom.classList.add(e), this.viewport = document.createElement("div"), this.viewport.classList.add("r-overlay-viewport"), this.dom.appendChild(this.viewport), this.Reveal.getRevealElement().appendChild(this.dom);
		}
		previewIframe(e) {
			if (typeof e != "string") return;
			let t;
			try {
				t = new URL(e, document.baseURI);
			} catch (e) {
				return;
			}
			if (t.protocol === "file:" && window.location.protocol !== "file:" || ![
				"http:",
				"https:",
				"file:"
			].includes(t.protocol) && t.href !== "about:blank") return;
			this.close(), this.state = { previewIframe: e }, this.createOverlay("r-overlay-preview"), this.dom.dataset.state = "loading", this.viewport.innerHTML = "<header class=\"r-overlay-header\">\n				<a class=\"r-overlay-header-button r-overlay-external\" target=\"_blank\" rel=\"noopener\"><span class=\"icon\"></span></a>\n				<button class=\"r-overlay-header-button r-overlay-close\"><span class=\"icon\"></span></button>\n			</header>\n			<div class=\"r-overlay-spinner\"></div>\n			<div class=\"r-overlay-content\">\n				<iframe></iframe>\n				<small class=\"r-overlay-content-inner\">\n					<span class=\"r-overlay-error x-frame-error\">Unable to load iframe. This is likely due to the site's policy (x-frame-options).</span>\n				</small>\n			</div>";
			let n = this.dom.querySelector("iframe");
			n.addEventListener("load", (e) => {
				this.dom.dataset.state = "loaded";
			}, false), n.src = t.href, this.dom.querySelector(".r-overlay-external").href = t.href, this.dom.querySelector(".r-overlay-close").addEventListener("click", (e) => {
				this.close(), e.preventDefault();
			}, false), this.dom.querySelector(".r-overlay-external").addEventListener("click", (e) => {
				this.close();
			}, false), this.Reveal.dispatchEvent({
				type: "previewiframe",
				data: { url: e }
			});
		}
		previewMedia(e, t, n) {
			if (t !== "image" && t !== "video") {
				console.warn("Please specify a valid media type to preview (image|video)");
				return;
			}
			this.close(), n = n || "scale-down", this.createOverlay("r-overlay-preview"), this.dom.dataset.state = "loading", this.dom.dataset.previewFit = n, this.viewport.innerHTML = "<header class=\"r-overlay-header\">\n				<button class=\"r-overlay-header-button r-overlay-close\">Esc <span class=\"icon\"></span></button>\n			</header>\n			<div class=\"r-overlay-spinner\"></div>\n			<div class=\"r-overlay-content\"></div>";
			let r = this.dom.querySelector(".r-overlay-content");
			if (t === "image") {
				this.state = {
					previewImage: e,
					previewFit: n
				};
				let t = document.createElement("img", {});
				t.src = e, r.appendChild(t), t.addEventListener("load", () => {
					this.dom.dataset.state = "loaded";
				}, false), t.addEventListener("error", () => {
					this.dom.dataset.state = "error", r.innerHTML = "<span class=\"r-overlay-error\">Unable to load image.</span>";
				}, false), this.dom.style.cursor = "zoom-out", this.dom.addEventListener("click", (e) => {
					this.close();
				}, false), this.Reveal.dispatchEvent({
					type: "previewimage",
					data: { url: e }
				});
			} else if (t === "video") {
				this.state = {
					previewVideo: e,
					previewFit: n
				};
				let t = document.createElement("video");
				t.autoplay = this.dom.dataset.previewAutoplay !== "false", t.controls = this.dom.dataset.previewControls !== "false", t.loop = this.dom.dataset.previewLoop === "true", t.muted = this.dom.dataset.previewMuted === "true", t.playsInline = true, t.src = e, r.appendChild(t), t.addEventListener("loadeddata", () => {
					this.dom.dataset.state = "loaded";
				}, false), t.addEventListener("error", () => {
					this.dom.dataset.state = "error", r.innerHTML = "<span class=\"r-overlay-error\">Unable to load video.</span>";
				}, false), this.Reveal.dispatchEvent({
					type: "previewvideo",
					data: { url: e }
				});
			} else throw Error("Please specify a valid media type to preview");
			this.dom.querySelector(".r-overlay-close").addEventListener("click", (e) => {
				this.close(), e.preventDefault();
			}, false);
		}
		previewImage(e, t) {
			this.previewMedia(e, "image", t);
		}
		previewVideo(e, t) {
			this.previewMedia(e, "video", t);
		}
		toggleHelp(e) {
			typeof e == "boolean" ? e ? this.showHelp() : this.close() : this.dom ? this.close() : this.showHelp();
		}
		showHelp() {
			if (this.Reveal.getConfig().help) {
				this.close(), this.createOverlay("r-overlay-help");
				let e = "<p class=\"title\">Keyboard Shortcuts</p>", t = this.Reveal.keyboard.getShortcuts(), n = this.Reveal.keyboard.getBindings();
				e += "<table><th>KEY</th><th>ACTION</th>";
				for (let n in t) e += `<tr><td>${n}</td><td>${t[n]}</td></tr>`;
				for (let t in n) n[t].key && n[t].description && (e += `<tr><td>${n[t].key}</td><td>${n[t].description}</td></tr>`);
				e += "</table>", this.viewport.innerHTML = `
				<header class="r-overlay-header">
					<button class="r-overlay-header-button r-overlay-close">Esc <span class="icon"></span></button>
				</header>
				<div class="r-overlay-content">
					<div class="r-overlay-help-content">${e}</div>
				</div>
			`, this.dom.querySelector(".r-overlay-close").addEventListener("click", (e) => {
					this.close(), e.preventDefault();
				}, false), this.Reveal.dispatchEvent({ type: "showhelp" });
			}
		}
		isOpen() {
			return !!this.dom;
		}
		close() {
			return this.dom ? (this.dom.remove(), this.dom = null, this.state = {}, this.Reveal.dispatchEvent({ type: "closeoverlay" }), true) : false;
		}
		getState() {
			return this.state;
		}
		setState(e) {
			this.stateProps.every((t) => this.state[t] === e[t]) || (e.previewIframe ? this.previewIframe(e.previewIframe) : e.previewImage ? this.previewImage(e.previewImage, e.previewFit) : e.previewVideo ? this.previewVideo(e.previewVideo, e.previewFit) : this.close());
		}
		onSlidesClicked(e) {
			let t = e.target, n = t.closest(this.iframeTriggerSelector), r = t.closest(this.mediaTriggerSelector);
			if (n) {
				if (e.metaKey || e.shiftKey || e.altKey) return;
				let t = n.getAttribute("data-preview-link"), r = typeof t == "string" && t.startsWith("http") ? t : n.getAttribute("href");
				r && (this.previewIframe(r), e.preventDefault());
			} else if (r) {
				if (r.hasAttribute("data-preview-image")) {
					let t = r.dataset.previewImage || r.getAttribute("src");
					t && (this.previewImage(t, r.dataset.previewFit), e.preventDefault());
				} else if (r.hasAttribute("data-preview-video")) {
					let t = r.dataset.previewVideo || r.getAttribute("src");
					if (!t) {
						let e = r.querySelector("source");
						e && (t = e.getAttribute("src"));
					}
					t && (this.previewVideo(t, r.dataset.previewFit), e.preventDefault());
				}
			}
		}
		destroy() {
			this.close();
		}
	}, F$1 = 40, I$1 = 1.03, xe$1 = class xe {
		constructor(e) {
			this.Reveal = e, this.touchStartX = 0, this.touchStartY = 0, this.touchStartCount = 0, this.touchCaptured = false, this.activePointers = /* @__PURE__ */ new Map(), this.onPointerDown = this.onPointerDown.bind(this), this.onPointerMove = this.onPointerMove.bind(this), this.onPointerUp = this.onPointerUp.bind(this), this.onPointerCancel = this.onPointerCancel.bind(this), this.onTouchStart = this.onTouchStart.bind(this), this.onTouchMove = this.onTouchMove.bind(this), this.onTouchEnd = this.onTouchEnd.bind(this);
		}
		bind() {
			let e = this.Reveal.getRevealElement();
			"onpointerdown" in window ? (e.addEventListener("pointerdown", this.onPointerDown, false), e.addEventListener("pointermove", this.onPointerMove, false), e.addEventListener("pointerup", this.onPointerUp, false), e.addEventListener("pointercancel", this.onPointerCancel, false)) : (e.addEventListener("touchstart", this.onTouchStart, false), e.addEventListener("touchmove", this.onTouchMove, false), e.addEventListener("touchend", this.onTouchEnd, false));
		}
		unbind() {
			let e = this.Reveal.getRevealElement();
			e.removeEventListener("pointerdown", this.onPointerDown, false), e.removeEventListener("pointermove", this.onPointerMove, false), e.removeEventListener("pointerup", this.onPointerUp, false), e.removeEventListener("pointercancel", this.onPointerCancel, false), e.removeEventListener("touchstart", this.onTouchStart, false), e.removeEventListener("touchmove", this.onTouchMove, false), e.removeEventListener("touchend", this.onTouchEnd, false);
		}
		isSwipePrevented(e) {
			if (a$1(e, "video[controls], audio[controls]")) return true;
			for (; e && typeof e.hasAttribute == "function";) {
				if (e.hasAttribute("data-prevent-swipe")) return true;
				e = e.parentNode;
			}
			return false;
		}
		isViewportZoomed() {
			if (!window.visualViewport || typeof window.visualViewport.scale != "number") return false;
			let e = window.visualViewport.scale;
			return this.visualViewportBaseScale = this.visualViewportBaseScale === void 0 ? e : Math.min(this.visualViewportBaseScale, e), e / this.visualViewportBaseScale > I$1;
		}
		onTouchStart(e) {
			if (this.touchCaptured = false, this.isSwipePrevented(e.target)) return true;
			this.touchStartX = e.touches[0].clientX, this.touchStartY = e.touches[0].clientY, this.touchStartCount = e.touches.length;
		}
		onTouchMove(e) {
			if (this.isSwipePrevented(e.target)) return true;
			let t = this.Reveal.getConfig();
			if (this.touchCaptured) _$1 && e.preventDefault();
			else {
				this.Reveal.onUserInput(e);
				let n = e.touches[0].clientX, r = e.touches[0].clientY;
				if (e.touches.length === 1 && this.touchStartCount !== 2) {
					let i = this.Reveal.availableRoutes({ includeFragments: true }), a = n - this.touchStartX, o = r - this.touchStartY;
					a > F$1 && Math.abs(a) > Math.abs(o) ? (this.touchCaptured = true, t.navigationMode === "linear" ? t.rtl ? this.Reveal.next() : this.Reveal.prev() : this.Reveal.left()) : a < -40 && Math.abs(a) > Math.abs(o) ? (this.touchCaptured = true, t.navigationMode === "linear" ? t.rtl ? this.Reveal.prev() : this.Reveal.next() : this.Reveal.right()) : o > F$1 && i.up ? (this.touchCaptured = true, t.navigationMode === "linear" ? this.Reveal.prev() : this.Reveal.up()) : o < -40 && i.down && (this.touchCaptured = true, t.navigationMode === "linear" ? this.Reveal.next() : this.Reveal.down()), t.embedded ? (this.touchCaptured || this.Reveal.isVerticalSlide()) && e.preventDefault() : e.preventDefault();
				}
			}
		}
		onTouchEnd(e) {
			this.touchCaptured && !this.Reveal.slideContent.isAllowedToPlayAudio() && this.Reveal.startEmbeddedContent(this.Reveal.getCurrentSlide()), this.touchCaptured = false;
		}
		getActiveTouches() {
			return Array.from(this.activePointers.values(), (e) => ({
				clientX: e.clientX,
				clientY: e.clientY
			}));
		}
		onPointerDown(e) {
			e.pointerType === "touch" && (this.activePointers.set(e.pointerId, e), e.touches = this.getActiveTouches(), this.onTouchStart(e));
		}
		onPointerMove(e) {
			e.pointerType === "touch" && (this.activePointers.set(e.pointerId, e), e.touches = this.getActiveTouches(), this.onTouchMove(e));
		}
		onPointerUp(e) {
			e.pointerType === "touch" && (this.activePointers.delete(e.pointerId), e.touches = this.getActiveTouches(), this.onTouchEnd(e));
		}
		onPointerCancel(e) {
			e.pointerType === "touch" && (this.activePointers.delete(e.pointerId), e.touches = this.getActiveTouches(), this.onTouchEnd(e));
		}
	}, L$1 = "focus", R$1 = "blur", Se$1 = class Se {
		constructor(e) {
			this.Reveal = e, this.onRevealPointerDown = this.onRevealPointerDown.bind(this), this.onDocumentPointerDown = this.onDocumentPointerDown.bind(this);
		}
		configure(e, t) {
			e.embedded ? this.blur() : (this.focus(), this.unbind());
		}
		bind() {
			this.Reveal.getConfig().embedded && this.Reveal.getRevealElement().addEventListener("pointerdown", this.onRevealPointerDown, false);
		}
		unbind() {
			this.Reveal.getRevealElement().removeEventListener("pointerdown", this.onRevealPointerDown, false), document.removeEventListener("pointerdown", this.onDocumentPointerDown, false);
		}
		focus() {
			this.state !== L$1 && (this.Reveal.getRevealElement().classList.add("focused"), document.addEventListener("pointerdown", this.onDocumentPointerDown, false)), this.state = L$1;
		}
		blur() {
			this.state !== R$1 && (this.Reveal.getRevealElement().classList.remove("focused"), document.removeEventListener("pointerdown", this.onDocumentPointerDown, false)), this.state = R$1;
		}
		isFocused() {
			return this.state === L$1;
		}
		destroy() {
			this.Reveal.getRevealElement().classList.remove("focused");
		}
		onRevealPointerDown(e) {
			this.focus();
		}
		onDocumentPointerDown(e) {
			let t = o$1(e.target, ".reveal");
			(!t || t !== this.Reveal.getRevealElement()) && this.blur();
		}
	}, Ce$1 = class Ce {
		constructor(e) {
			this.Reveal = e;
		}
		render() {
			this.element = document.createElement("div"), this.element.className = "speaker-notes", this.element.setAttribute("data-prevent-swipe", ""), this.element.setAttribute("tabindex", "0"), this.Reveal.getRevealElement().appendChild(this.element);
		}
		configure(e, t) {
			e.showNotes && this.element.setAttribute("data-layout", typeof e.showNotes == "string" ? e.showNotes : "inline");
		}
		update() {
			this.Reveal.getConfig().showNotes && this.element && this.Reveal.getCurrentSlide() && !this.Reveal.isScrollView() && !this.Reveal.isPrintView() && (this.element.innerHTML = this.getSlideNotes() || "<span class=\"notes-placeholder\">No notes on this slide.</span>");
		}
		updateVisibility() {
			this.Reveal.getConfig().showNotes && this.hasNotes() && !this.Reveal.isScrollView() && !this.Reveal.isPrintView() ? this.Reveal.getRevealElement().classList.add("show-notes") : this.Reveal.getRevealElement().classList.remove("show-notes");
		}
		hasNotes() {
			return this.Reveal.getSlidesElement().querySelectorAll("[data-notes], aside.notes").length > 0;
		}
		isSpeakerNotesWindow() {
			return !!window.location.search.match(/receiver/gi);
		}
		getSlideNotes(e = this.Reveal.getCurrentSlide()) {
			if (e.hasAttribute("data-notes")) return e.getAttribute("data-notes");
			let t = e.querySelectorAll("aside.notes");
			return t ? Array.from(t).map((e) => e.innerHTML).join("\n") : null;
		}
		destroy() {
			this.element.remove();
		}
	}, we$1 = class we {
		constructor(e, t) {
			this.diameter = 100, this.diameter2 = this.diameter / 2, this.thickness = 6, this.playing = false, this.progress = 0, this.progressOffset = 1, this.container = e, this.progressCheck = t, this.canvas = document.createElement("canvas"), this.canvas.className = "playback", this.canvas.width = this.diameter, this.canvas.height = this.diameter, this.canvas.style.width = this.diameter2 + "px", this.canvas.style.height = this.diameter2 + "px", this.context = this.canvas.getContext("2d"), this.container.appendChild(this.canvas), this.render();
		}
		setPlaying(e) {
			let t = this.playing;
			this.playing = e, !t && this.playing ? this.animate() : this.render();
		}
		animate() {
			let e = this.progress;
			this.progress = this.progressCheck(), e > .8 && this.progress < .2 && (this.progressOffset = this.progress), this.render(), this.playing && requestAnimationFrame(this.animate.bind(this));
		}
		render() {
			let e = this.playing ? this.progress : 0, t = this.diameter2 - this.thickness, n = this.diameter2, r = this.diameter2;
			this.progressOffset += (1 - this.progressOffset) * .1;
			let i = -Math.PI / 2 + Math.PI * 2 * e, a = -Math.PI / 2 + this.progressOffset * (Math.PI * 2);
			this.context.save(), this.context.clearRect(0, 0, this.diameter, this.diameter), this.context.beginPath(), this.context.arc(n, r, t + 4, 0, Math.PI * 2, false), this.context.fillStyle = "rgba( 0, 0, 0, 0.4 )", this.context.fill(), this.context.beginPath(), this.context.arc(n, r, t, 0, Math.PI * 2, false), this.context.lineWidth = this.thickness, this.context.strokeStyle = "rgba( 255, 255, 255, 0.2 )", this.context.stroke(), this.playing && (this.context.beginPath(), this.context.arc(n, r, t, a, i, false), this.context.lineWidth = this.thickness, this.context.strokeStyle = "#fff", this.context.stroke()), this.context.translate(n - 14, r - 14), this.playing ? (this.context.fillStyle = "#fff", this.context.fillRect(0, 0, 10, 28), this.context.fillRect(18, 0, 10, 28)) : (this.context.beginPath(), this.context.translate(4, 0), this.context.moveTo(0, 0), this.context.lineTo(24, 14), this.context.lineTo(0, 28), this.context.fillStyle = "#fff", this.context.fill()), this.context.restore();
		}
		on(e, t) {
			this.canvas.addEventListener(e, t, false);
		}
		off(e, t) {
			this.canvas.removeEventListener(e, t, false);
		}
		destroy() {
			this.playing = false, this.canvas.parentNode && this.container.removeChild(this.canvas);
		}
	}, Te$1 = {
		width: 960,
		height: 700,
		margin: .04,
		minScale: .2,
		maxScale: 2,
		controls: true,
		controlsTutorial: true,
		controlsLayout: "bottom-right",
		controlsBackArrows: "faded",
		progress: true,
		slideNumber: false,
		showSlideNumber: "all",
		hashOneBasedIndex: false,
		hash: false,
		respondToHashChanges: true,
		jumpToSlide: true,
		history: false,
		keyboard: true,
		keyboardCondition: null,
		disableLayout: false,
		overview: true,
		center: true,
		touch: true,
		loop: false,
		rtl: false,
		navigationMode: "default",
		shuffle: false,
		fragments: true,
		fragmentInURL: true,
		embedded: false,
		help: true,
		pause: true,
		showNotes: false,
		showHiddenSlides: false,
		autoPlayMedia: null,
		preloadIframes: null,
		mouseWheel: false,
		previewLinks: false,
		viewDistance: 3,
		mobileViewDistance: 2,
		display: "block",
		hideInactiveCursor: true,
		hideCursorTime: 5e3,
		sortFragmentsOnSync: true,
		autoAnimate: true,
		autoAnimateMatcher: null,
		autoAnimateEasing: "ease",
		autoAnimateDuration: 1,
		autoAnimateUnmatched: true,
		autoAnimateStyles: [
			"opacity",
			"color",
			"background-color",
			"padding",
			"font-size",
			"line-height",
			"letter-spacing",
			"border-width",
			"border-color",
			"border-radius",
			"outline",
			"outline-offset"
		],
		autoSlide: 0,
		autoSlideStoppable: true,
		autoSlideMethod: null,
		defaultTiming: null,
		postMessage: true,
		postMessageEvents: false,
		focusBodyOnPageVisibilityChange: true,
		transition: "slide",
		transitionSpeed: "default",
		backgroundTransition: "fade",
		parallaxBackgroundImage: "",
		parallaxBackgroundSize: "",
		parallaxBackgroundRepeat: "",
		parallaxBackgroundPosition: "",
		parallaxBackgroundHorizontal: null,
		parallaxBackgroundVertical: null,
		view: null,
		scrollLayout: "full",
		scrollSnap: "mandatory",
		scrollProgress: "auto",
		scrollActivationWidth: 435,
		pdfMaxPagesPerSlide: Infinity,
		pdfSeparateFragments: true,
		pdfPageHeightOffset: -1,
		dependencies: [],
		plugins: []
	}, Ee$1 = "6.0.2";
	//#endregion
	//#region js/reveal.js
	function z$1(a, s) {
		arguments.length < 2 && (s = arguments[0], a = document.querySelector(".reveal"));
		let l = {}, f = {}, p = false, m = false, h, _, v, y, b = {
			hasNavigatedHorizontally: false,
			hasNavigatedVertically: false
		}, x = [], S = 1, T = {
			layout: "",
			overview: ""
		}, D = {}, ie = "idle", O = 0, k, se = 0, ce = -1, A = false, j = new ee$1(l), M = new ne$1(l), N = new re$1(l), ve = new oe$1(l), F = new ae$1(l), I = new le$1(l), L = new ue$1(l), R = new de$1(l), z = new fe$1(l), B = new pe$1(l), V = new me$1(l), H = new he$1(l), U = new ge$1(l), De = new _e$1(l), W = new ye$1(l), G = new be$1(l), K = new Se$1(l), Oe = new xe$1(l), q = new Ce$1(l);
		function ke(e) {
			if (!a) throw "Unable to find presentation root (<div class=\"reveal\">).";
			if (p) throw "Reveal.js has already been initialized.";
			if (p = true, D.wrapper = a, D.slides = a.querySelector(".slides"), !D.slides) throw "Unable to find slides container (<div class=\"slides\">).";
			return f = P$1(P$1(P$1(P$1(P$1({}, Te$1), f), s), e), u$1()), /print-pdf/gi.test(window.location.search) && (f.view = "print"), Ae(), window.addEventListener("load", Y, false), W.load(f.plugins, f.dependencies).then(je), new Promise((e) => l.on("ready", e));
		}
		function Ae() {
			f.embedded === true ? D.viewport = o$1(a, ".reveal-viewport") || a : (D.viewport = document.body, document.documentElement.classList.add("reveal-full-page")), D.viewport.classList.add("reveal-viewport");
		}
		function je() {
			p !== false && (m = true, Ne(), Pe(), Ve(), ze(), Be(), vt(), He(), F.update(true), Me(), V.readURL(), setTimeout(() => {
				D.slides.classList.remove("no-transition"), D.wrapper.classList.add("ready"), J({
					type: "ready",
					data: {
						indexh: h,
						indexv: _,
						currentSlide: y
					}
				});
			}, 1));
		}
		function Me() {
			let e = f.view === "print", t = f.view === "scroll" || f.view === "reader";
			(e || t) && (e ? We() : Oe.unbind(), D.viewport.classList.add("loading-scroll-mode"), e ? document.readyState === "complete" ? L.activate() : window.addEventListener("load", () => L.activate()) : I.activate());
		}
		function Ne() {
			f.showHiddenSlides || t$1(D.wrapper, "section[data-visibility=\"hidden\"]").forEach((e) => {
				let t = e.parentNode;
				t.childElementCount === 1 && /section/i.test(t.nodeName) ? t.remove() : e.remove();
			});
		}
		function Pe() {
			D.slides.classList.add("no-transition"), g$1 ? D.wrapper.classList.add("no-hover") : D.wrapper.classList.remove("no-hover"), F.render(), M.render(), N.render(), H.render(), U.render(), q.render(), D.pauseOverlay = c$1(D.wrapper, "div", "pause-overlay", f.controls ? "<button class=\"resume-button\">Resume presentation</button>" : null), D.statusElement = Fe(), D.wrapper.setAttribute("role", "application");
		}
		function Fe() {
			let e = D.wrapper.querySelector(".aria-status");
			return e || (e = document.createElement("div"), e.style.position = "absolute", e.style.height = "1px", e.style.width = "1px", e.style.overflow = "hidden", e.style.clip = "rect( 1px, 1px, 1px, 1px )", e.classList.add("aria-status"), e.setAttribute("aria-live", "polite"), e.setAttribute("aria-atomic", "true"), D.wrapper.appendChild(e)), e;
		}
		function Ie(e) {
			D.statusElement.textContent = e;
		}
		function Le(e) {
			let t = "";
			if (e.nodeType === 3) t += e.textContent.trim();
			else if (e.nodeType === 1) {
				let n = e.getAttribute("aria-hidden"), r = window.getComputedStyle(e).display === "none";
				if (n !== "true" && !r) {
					if (e.tagName === "IMG" || e.tagName === "VIDEO") {
						let n = e.getAttribute("alt");
						n && (t += Re(n));
					}
					Array.from(e.childNodes).forEach((e) => {
						t += Le(e);
					}), [
						"P",
						"DIV",
						"UL",
						"OL",
						"LI",
						"H1",
						"H2",
						"H3",
						"H4",
						"H5",
						"H6",
						"BLOCKQUOTE"
					].includes(e.tagName) && t.trim() !== "" && (t = Re(t));
				}
			}
			return t = t.trim(), t === "" ? "" : t + " ";
		}
		function Re(e) {
			let t = e.trim();
			return t === "" ? e : /[.!?]$/.test(t) ? t : t + ".";
		}
		function ze() {
			setInterval(() => {
				(!I.isActive() && D.wrapper.scrollTop !== 0 || D.wrapper.scrollLeft !== 0) && (D.wrapper.scrollTop = 0, D.wrapper.scrollLeft = 0);
			}, 1e3);
		}
		function Be() {
			document.addEventListener("fullscreenchange", $t), document.addEventListener("webkitfullscreenchange", $t);
		}
		function Ve() {
			f.postMessage && window.addEventListener("message", Jt, false);
		}
		function He(t) {
			let r = P$1({}, f);
			if (typeof t == "object" && e$1(f, t), l.isReady() === false) return;
			let i = D.wrapper.querySelectorAll(C$1).length;
			D.wrapper.classList.remove(r.transition), D.wrapper.classList.add(f.transition), D.wrapper.setAttribute("data-transition-speed", f.transitionSpeed), D.wrapper.setAttribute("data-background-transition", f.backgroundTransition), D.viewport.style.setProperty("--slide-width", typeof f.width == "string" ? f.width : f.width + "px"), D.viewport.style.setProperty("--slide-height", typeof f.height == "string" ? f.height : f.height + "px"), f.shuffle && yt(), n$1(D.wrapper, "embedded", f.embedded), n$1(D.wrapper, "rtl", f.rtl), n$1(D.wrapper, "center", f.center), f.pause === false && ct(), ve.reset(), k && (k.destroy(), k = null), i > 1 && f.autoSlide && f.autoSlideStoppable && (k = new we$1(D.wrapper, () => Math.min(Math.max((Date.now() - ce) / O, 0), 1)), k.on("click", en), A = false), f.navigationMode === "default" ? D.wrapper.removeAttribute("data-navigation-mode") : D.wrapper.setAttribute("data-navigation-mode", f.navigationMode), q.configure(f, r), K.configure(f, r), De.configure(f, r), H.configure(f, r), U.configure(f, r), B.configure(f, r), R.configure(f, r), M.configure(f, r), gt();
		}
		function Ue() {
			window.addEventListener("resize", Zt, false), f.touch && Oe.bind(), f.keyboard && B.bind(), f.progress && U.bind(), f.respondToHashChanges && V.bind(), H.bind(), K.bind(), D.slides.addEventListener("click", Xt, false), D.slides.addEventListener("transitionend", Yt, false), D.pauseOverlay.addEventListener("click", ct, false), f.focusBodyOnPageVisibilityChange && document.addEventListener("visibilitychange", Qt, false);
		}
		function We() {
			Oe.unbind(), K.unbind(), B.unbind(), H.unbind(), U.unbind(), V.unbind(), window.removeEventListener("resize", Zt, false), D.slides.removeEventListener("click", Xt, false), D.slides.removeEventListener("transitionend", Yt, false), D.pauseOverlay.removeEventListener("click", ct, false);
		}
		function Ge() {
			p = false, m !== false && (We(), Rt(), q.destroy(), K.destroy(), G.destroy(), W.destroy(), De.destroy(), H.destroy(), U.destroy(), F.destroy(), M.destroy(), N.destroy(), document.removeEventListener("fullscreenchange", $t), document.removeEventListener("webkitfullscreenchange", $t), document.removeEventListener("visibilitychange", Qt, false), window.removeEventListener("message", Jt, false), window.removeEventListener("load", Y, false), D.pauseOverlay && D.pauseOverlay.remove(), D.statusElement && D.statusElement.remove(), document.documentElement.classList.remove("reveal-full-page"), D.wrapper.classList.remove("ready", "center", "has-horizontal-slides", "has-vertical-slides"), D.wrapper.removeAttribute("data-transition-speed"), D.wrapper.removeAttribute("data-background-transition"), D.viewport.classList.remove("reveal-viewport"), D.viewport.style.removeProperty("--slide-width"), D.viewport.style.removeProperty("--slide-height"), D.slides.style.removeProperty("width"), D.slides.style.removeProperty("height"), D.slides.style.removeProperty("zoom"), D.slides.style.removeProperty("left"), D.slides.style.removeProperty("top"), D.slides.style.removeProperty("bottom"), D.slides.style.removeProperty("right"), D.slides.style.removeProperty("transform"), Array.from(D.wrapper.querySelectorAll(C$1)).forEach((e) => {
				e.style.removeProperty("display"), e.style.removeProperty("top"), e.removeAttribute("hidden"), e.removeAttribute("aria-hidden"), e.removeAttribute("inert");
			}));
		}
		function Ke(e, t, n) {
			a.addEventListener(e, t, n);
		}
		function qe(e, t, n) {
			a.removeEventListener(e, t, n);
		}
		function Je(e) {
			typeof e.layout == "string" && (T.layout = e.layout), typeof e.overview == "string" && (T.overview = e.overview), T.layout ? i$1(D.slides, T.layout + " " + T.overview) : i$1(D.slides, T.overview);
		}
		function J({ target: t = D.wrapper, type: n, data: r, bubbles: i = true }) {
			let a = document.createEvent("HTMLEvents", 1, 2);
			return a.initEvent(n, i, true), e$1(a, r), t.dispatchEvent(a), t === D.wrapper && Xe(n), a;
		}
		function Ye(e) {
			J({
				type: "slidechanged",
				data: {
					indexh: h,
					indexv: _,
					previousSlide: v,
					currentSlide: y,
					origin: e
				}
			});
		}
		function Xe(t, n) {
			if (f.postMessageEvents && window.parent !== window.self) {
				let r = {
					namespace: "reveal",
					eventName: t,
					state: It()
				};
				e$1(r, n), window.parent.postMessage(JSON.stringify(r), "*");
			}
		}
		function Y() {
			if (D.wrapper && !L.isActive()) {
				let e = D.viewport.offsetWidth, t = D.viewport.offsetHeight;
				if (!f.disableLayout) {
					g$1 && !f.embedded && document.documentElement.style.setProperty("--vh", window.innerHeight * .01 + "px");
					let n = I.isActive() ? $e(e, t) : $e(), r = S;
					Ze(f.width, f.height), D.slides.style.width = n.width + "px", D.slides.style.height = n.height + "px", S = Math.min(n.presentationWidth / n.width, n.presentationHeight / n.height), S = Math.max(S, f.minScale), S = Math.min(S, f.maxScale), S = Math.round(S * 100) / 100, S === 1 || I.isActive() ? (D.slides.style.zoom = "", D.slides.style.left = "", D.slides.style.top = "", D.slides.style.bottom = "", D.slides.style.right = "", Je({ layout: "" })) : (D.slides.style.zoom = "", D.slides.style.left = "50%", D.slides.style.top = "50%", D.slides.style.bottom = "auto", D.slides.style.right = "auto", Je({ layout: "translate(-50%, -50%) scale(" + S + ")" }));
					let i = Array.from(D.wrapper.querySelectorAll(C$1)).filter((e) => e.style.display !== "none"), a = Array(i.length);
					for (let e = 0, t = i.length; e < t; e++) {
						let t = i[e];
						f.center || t.classList.contains("center") ? t.classList.contains("stack") ? a[e] = 0 : a[e] = Math.max((n.height - t.scrollHeight) / 2, 0) + "px" : a[e] = "";
					}
					for (let e = 0, t = i.length; e < t; e++) i[e].style.top = a[e];
					r !== S && J({
						type: "resize",
						data: {
							oldScale: r,
							scale: S,
							size: n
						}
					});
				}
				Qe(), D.viewport.style.setProperty("--slide-scale", S), D.viewport.style.setProperty("--viewport-width", e + "px"), D.viewport.style.setProperty("--viewport-height", t + "px"), I.layout(), U.update(), F.updateParallax(), z.isActive() && z.update();
			}
		}
		function Ze(e, n) {
			t$1(D.slides, "section > .stretch, section > .r-stretch").forEach((t) => {
				let r = d$1(t, n);
				if (/(img|video)/gi.test(t.nodeName)) {
					let n = t.naturalWidth || t.videoWidth, i = t.naturalHeight || t.videoHeight, a = Math.min(e / n, r / i);
					t.style.width = n * a + "px", t.style.height = i * a + "px";
				} else t.style.width = e + "px", t.style.height = r + "px";
			});
		}
		function Qe() {
			if (D.wrapper && !f.disableLayout && !L.isActive() && typeof f.scrollActivationWidth == "number" && f.view !== "scroll") {
				let e = $e();
				e.presentationWidth > 0 && e.presentationWidth <= f.scrollActivationWidth ? I.isActive() || (F.create(), I.activate()) : I.isActive() && I.deactivate();
			}
		}
		function $e(e, t) {
			let n = f.width, r = f.height;
			f.disableLayout && (n = D.slides.offsetWidth, r = D.slides.offsetHeight);
			let i = {
				width: n,
				height: r,
				presentationWidth: e || D.wrapper.offsetWidth,
				presentationHeight: t || D.wrapper.offsetHeight
			};
			return i.presentationWidth -= i.presentationWidth * f.margin, i.presentationHeight -= i.presentationHeight * f.margin, typeof i.width == "string" && /%$/.test(i.width) && (i.width = parseInt(i.width, 10) / 100 * i.presentationWidth), typeof i.height == "string" && /%$/.test(i.height) && (i.height = parseInt(i.height, 10) / 100 * i.presentationHeight), i;
		}
		function et(e, t) {
			typeof e == "object" && typeof e.setAttribute == "function" && e.setAttribute("data-previous-indexv", t || 0);
		}
		function tt(e) {
			if (typeof e == "object" && typeof e.setAttribute == "function" && e.classList.contains("stack")) {
				let t = e.hasAttribute("data-start-indexv") ? "data-start-indexv" : "data-previous-indexv";
				return parseInt(e.getAttribute(t) || 0, 10);
			}
			return 0;
		}
		function nt(e = y) {
			return e && e.parentNode && !!e.parentNode.nodeName.match(/section/i);
		}
		function rt(e = y) {
			return e.classList.contains(".stack") || e.querySelector("section") !== null;
		}
		function it() {
			return y && nt(y) ? !y.nextElementSibling : false;
		}
		function at() {
			return h === 0 && _ === 0;
		}
		function ot() {
			return y ? !(y.nextElementSibling || nt(y) && y.parentNode.nextElementSibling) : false;
		}
		function st() {
			if (f.pause) {
				let e = D.wrapper.classList.contains("paused");
				Rt(), D.wrapper.classList.add("paused"), e === false && J({ type: "paused" });
			}
		}
		function ct() {
			let e = D.wrapper.classList.contains("paused");
			D.wrapper.classList.remove("paused"), $(), e && J({ type: "resumed" });
		}
		function lt(e) {
			typeof e == "boolean" ? e ? st() : ct() : ut() ? ct() : st();
		}
		function ut() {
			return D.wrapper.classList.contains("paused");
		}
		function dt(e) {
			typeof e == "boolean" ? e ? N.show() : N.hide() : N.isVisible() ? N.hide() : N.show();
		}
		function ft(e) {
			typeof e == "boolean" ? e ? Bt() : zt() : A ? Bt() : zt();
		}
		function pt() {
			return !!(O && !A);
		}
		function X(e, t, n, r) {
			if (J({
				type: "beforeslidechange",
				data: {
					indexh: e === void 0 ? h : e,
					indexv: t === void 0 ? _ : t,
					origin: r
				}
			}).defaultPrevented) return;
			v = y;
			let i = D.wrapper.querySelectorAll(w$1);
			if (I.isActive()) {
				let n = I.getSlideByIndices(e, t);
				n && I.scrollToSlide(n);
				return;
			}
			if (i.length === 0) return;
			t === void 0 && !z.isActive() && (t = tt(i[e])), v && v.parentNode && v.parentNode.classList.contains("stack") && et(v.parentNode, _);
			let o = x.concat();
			x.length = 0;
			let s = h || 0, c = _ || 0;
			h = bt(w$1, e === void 0 ? h : e), _ = bt(te$1, t === void 0 ? _ : t);
			let l = h !== s || _ !== c;
			l || (v = null);
			let u = i[h], d = u.querySelectorAll("section");
			a.classList.toggle("is-vertical-slide", d.length > 1), y = d[_] || u;
			let p = false;
			l && v && y && !z.isActive() && (ie = "running", p = mt(v, y, s, c), p && D.slides.classList.add("disable-slide-transitions")), Ct(), Y(), z.isActive() && z.update(), n !== void 0 && R.goto(n), v && v !== y && (v.classList.remove("present"), v.setAttribute("aria-hidden", "true"), at() && setTimeout(() => {
				kt().forEach((e) => {
					et(e, 0);
				});
			}, 0));
			stateLoop: for (let e = 0, t = x.length; e < t; e++) {
				for (let t = 0; t < o.length; t++) if (o[t] === x[e]) {
					o.splice(t, 1);
					continue stateLoop;
				}
				D.viewport.classList.add(x[e]), J({ type: x[e] });
			}
			for (; o.length;) D.viewport.classList.remove(o.pop());
			l && (j.afterSlideChanged(), Ye(r)), (l || !v) && (j.stopEmbeddedContent(v), j.startEmbeddedContent(y)), requestAnimationFrame(() => {
				Ie(Le(y));
			}), U.update(), H.update(), q.update(), F.update(), F.updateParallax(), M.update(), R.update(), V.writeURL(), $(), p && (setTimeout(() => {
				D.slides.classList.remove("disable-slide-transitions");
			}, 0), f.autoAnimate && ve.run(v, y));
		}
		function mt(e, t, n, r) {
			return e.hasAttribute("data-auto-animate") && t.hasAttribute("data-auto-animate") && e.getAttribute("data-auto-animate-id") === t.getAttribute("data-auto-animate-id") && !(h > n || _ > r ? t : e).hasAttribute("data-auto-animate-restart");
		}
		function ht(e, t, n) {
			let r = h || 0;
			h = t, _ = n;
			let i = y !== e;
			v = y, y = e, y && v && f.autoAnimate && mt(v, y, r, _) && ve.run(v, y), i && (j.afterSlideChanged(), v && (j.stopEmbeddedContent(v), j.stopEmbeddedContent(v.slideBackgroundElement)), j.startEmbeddedContent(y), j.startEmbeddedContent(y.slideBackgroundElement)), requestAnimationFrame(() => {
				Ie(Le(y));
			}), Ye();
		}
		function gt() {
			We(), Ue(), Y(), O = f.autoSlide, $(), F.create(), V.writeURL(), f.sortFragmentsOnSync === true && R.sortAll(), h !== void 0 && (h = bt(w$1, h), _ = bt(te$1, _)), H.update(), U.update(), Ct(), q.update(), q.updateVisibility(), G.update(), F.update(true), M.update(), j.formatEmbeddedContent(), f.autoPlayMedia === false ? j.stopEmbeddedContent(y, { unloadIframes: false }) : j.startEmbeddedContent(y), z.isActive() && z.layout(), J({ type: "sync" });
		}
		function _t(e = y) {
			F.sync(e), R.sync(e), j.load(e), F.update(), q.update(), J({
				type: "slidesync",
				data: { slide: e }
			});
		}
		function vt() {
			Q().forEach((e) => {
				t$1(e, "section").forEach((e, t) => {
					t > 0 && (e.classList.remove("present"), e.classList.remove("past"), e.classList.add("future"), e.setAttribute("aria-hidden", "true"));
				});
			});
		}
		function yt(e = Q()) {
			e.forEach((t, n) => {
				let r = e[Math.floor(Math.random() * e.length)];
				r.parentNode === t.parentNode && t.parentNode.insertBefore(t, r);
				let i = t.querySelectorAll("section");
				i.length && yt(i);
			});
		}
		function bt(e, n) {
			let r = t$1(D.wrapper, e), i = r.length, a = I.isActive() || L.isActive(), o = false, s = false;
			if (i) {
				f.loop && (n >= i && (o = true), n %= i, n < 0 && (n = i + n, s = true)), n = Math.max(Math.min(n, i - 1), 0);
				for (let e = 0; e < i; e++) {
					let t = r[e], i = f.rtl && !nt(t);
					if (t.classList.remove("past"), t.classList.remove("present"), t.classList.remove("future"), t.setAttribute("hidden", ""), t.setAttribute("aria-hidden", "true"), t.querySelector("section") && t.classList.add("stack"), a) {
						t.classList.add("present");
						continue;
					}
					e < n ? (t.classList.add(i ? "future" : "past"), f.fragments && xt(t)) : e > n ? (t.classList.add(i ? "past" : "future"), f.fragments && St(t)) : e === n && f.fragments && (o ? St(t) : s && xt(t));
				}
				let e = r[n], t = e.classList.contains("present");
				e.classList.add("present"), e.removeAttribute("hidden"), e.removeAttribute("aria-hidden"), t || J({
					target: e,
					type: "visible",
					bubbles: false
				});
				let c = e.getAttribute("data-state");
				c && (x = x.concat(c.split(" ")));
			} else n = 0;
			return n;
		}
		function xt(e) {
			t$1(e, ".fragment").forEach((e) => {
				e.classList.add("visible"), e.classList.remove("current-fragment");
			});
		}
		function St(e) {
			t$1(e, ".fragment.visible").forEach((e) => {
				e.classList.remove("visible", "current-fragment");
			});
		}
		function Ct() {
			let e = Q(), n = e.length, r, i;
			if (n && h !== void 0) {
				let a = z.isActive(), o = a ? 10 : f.viewDistance;
				g$1 && (o = a ? 6 : f.mobileViewDistance), L.isActive() && (o = Number.MAX_VALUE);
				for (let s = 0; s < n; s++) {
					let c = e[s], l = t$1(c, "section"), u = l.length;
					if (r = Math.abs((h || 0) - s) || 0, f.loop && (r = Math.abs(((h || 0) - s) % (n - o)) || 0), r < o ? j.load(c) : j.unload(c), u) {
						let e = a ? 0 : tt(c);
						for (let t = 0; t < u; t++) {
							let n = l[t];
							i = Math.abs(s === (h || 0) ? (_ || 0) - t : t - e), r + i < o ? j.load(n) : j.unload(n);
						}
					}
				}
				jt() ? D.wrapper.classList.add("has-vertical-slides") : D.wrapper.classList.remove("has-vertical-slides"), At() ? D.wrapper.classList.add("has-horizontal-slides") : D.wrapper.classList.remove("has-horizontal-slides");
			}
			let a = z.isActive() || I.isActive() || L.isActive();
			t$1(D.wrapper, C$1).forEach((e) => {
				e.toggleAttribute("inert", !a && e !== y && !e.contains(y));
			});
		}
		function Z({ includeFragments: e = false } = {}) {
			let t = D.wrapper.querySelectorAll(w$1), n = D.wrapper.querySelectorAll(te$1), r = {
				left: h > 0,
				right: h < t.length - 1,
				up: _ > 0,
				down: _ < n.length - 1
			};
			if (f.loop && (t.length > 1 && (r.left = true, r.right = true), n.length > 1 && (r.up = true, r.down = true)), t.length > 1 && f.navigationMode === "linear" && (r.right = r.right || r.down, r.left = r.left || r.up), e === true) {
				let e = R.availableRoutes();
				r.left = r.left || e.prev, r.up = r.up || e.prev, r.down = r.down || e.next, r.right = r.right || e.next;
			}
			if (f.rtl) {
				let e = r.left;
				r.left = r.right, r.right = e;
			}
			return r;
		}
		function wt(e = y) {
			let t = Q(), n = 0;
			mainLoop: for (let r = 0; r < t.length; r++) {
				let i = t[r], a = i.querySelectorAll("section");
				for (let t = 0; t < a.length; t++) {
					if (a[t] === e) break mainLoop;
					a[t].dataset.visibility !== "uncounted" && n++;
				}
				if (i === e) break;
				i.classList.contains("stack") === false && i.dataset.visibility !== "uncounted" && n++;
			}
			return n;
		}
		function Tt() {
			let e = Nt(), t = wt();
			if (y) {
				let e = y.querySelectorAll(".fragment");
				if (e.length > 0) {
					let n = y.querySelectorAll(".fragment.visible");
					t += n.length / e.length * .9;
				}
			}
			return Math.min(t / (e - 1), 1);
		}
		function Et(e) {
			let n = h, r = _, i;
			if (e) {
				if (I.isActive()) n = parseInt(e.getAttribute("data-index-h"), 10), e.getAttribute("data-index-v") && (r = parseInt(e.getAttribute("data-index-v"), 10));
				else {
					let i = nt(e), a = i ? e.parentNode : e, o = Q();
					n = Math.max(o.indexOf(a), 0), r = void 0, i && (r = Math.max(t$1(e.parentNode, "section").indexOf(e), 0));
				}
			}
			if (!e && y && y.querySelectorAll(".fragment").length > 0) {
				let e = y.querySelector(".current-fragment");
				i = e && e.hasAttribute("data-fragment-index") ? parseInt(e.getAttribute("data-fragment-index"), 10) : y.querySelectorAll(".fragment.visible").length - 1;
			}
			return {
				h: n,
				v: r,
				f: i
			};
		}
		function Dt() {
			return t$1(D.wrapper, C$1 + ":not(.stack):not([data-visibility=\"uncounted\"])");
		}
		function Q() {
			return t$1(D.wrapper, w$1);
		}
		function Ot() {
			return t$1(D.wrapper, ".slides>section>section");
		}
		function kt() {
			return t$1(D.wrapper, w$1 + ".stack");
		}
		function At() {
			return Q().length > 1;
		}
		function jt() {
			return Ot().length > 1;
		}
		function Mt() {
			return Dt().map((e) => {
				let t = {};
				for (let n = 0; n < e.attributes.length; n++) {
					let r = e.attributes[n];
					t[r.name] = r.value;
				}
				return t;
			});
		}
		function Nt() {
			return Dt().length;
		}
		function Pt(e, t) {
			let n = Q()[e], r = n && n.querySelectorAll("section");
			return r && r.length && typeof t == "number" ? r ? r[t] : void 0 : n;
		}
		function Ft(e, t) {
			let n = typeof e == "number" ? Pt(e, t) : e;
			if (n) return n.slideBackgroundElement;
		}
		function It() {
			let e = Et();
			return P$1({
				indexh: e.h,
				indexv: e.v,
				indexf: e.f,
				paused: ut(),
				overview: z.isActive()
			}, G.getState());
		}
		function Lt(e) {
			if (typeof e == "object") {
				X(r$1(e.indexh), r$1(e.indexv), r$1(e.indexf));
				let t = r$1(e.paused), n = r$1(e.overview);
				typeof t == "boolean" && t !== ut() && lt(t), typeof n == "boolean" && n !== z.isActive() && z.toggle(n), G.setState(e);
			}
		}
		function $() {
			if (Rt(), y && f.autoSlide !== false) {
				let e = y.querySelector(".current-fragment[data-autoslide]"), n = e ? e.getAttribute("data-autoslide") : null, r = y.parentNode ? y.parentNode.getAttribute("data-autoslide") : null, i = y.getAttribute("data-autoslide");
				n ? O = parseInt(n, 10) : i ? O = parseInt(i, 10) : r ? O = parseInt(r, 10) : (O = f.autoSlide, y.querySelectorAll(".fragment").length === 0 && t$1(y, "video, audio").forEach((e) => {
					e.hasAttribute("data-autoplay") && O && e.duration * 1e3 / e.playbackRate > O && (O = e.duration * 1e3 / e.playbackRate + 1e3);
				})), O && !A && !ut() && !z.isActive() && (!ot() || R.availableRoutes().next || f.loop === true) && (se = setTimeout(() => {
					typeof f.autoSlideMethod == "function" ? f.autoSlideMethod() : Kt(), $();
				}, O), ce = Date.now()), k && k.setPlaying(se !== -1);
			}
		}
		function Rt() {
			clearTimeout(se), se = -1;
		}
		function zt() {
			O && !A && (A = true, J({ type: "autoslidepaused" }), clearTimeout(se), k && k.setPlaying(false));
		}
		function Bt() {
			O && A && (A = false, J({ type: "autoslideresumed" }), $());
		}
		function Vt({ skipFragments: e = false } = {}) {
			if (b.hasNavigatedHorizontally = true, I.isActive()) return I.prev();
			f.rtl ? (z.isActive() || e || R.next() === false) && Z().left && X(h + 1, f.navigationMode === "grid" ? _ : void 0) : (z.isActive() || e || R.prev() === false) && Z().left && X(h - 1, f.navigationMode === "grid" ? _ : void 0);
		}
		function Ht({ skipFragments: e = false } = {}) {
			if (b.hasNavigatedHorizontally = true, I.isActive()) return I.next();
			f.rtl ? (z.isActive() || e || R.prev() === false) && Z().right && X(h - 1, f.navigationMode === "grid" ? _ : void 0) : (z.isActive() || e || R.next() === false) && Z().right && X(h + 1, f.navigationMode === "grid" ? _ : void 0);
		}
		function Ut({ skipFragments: e = false } = {}) {
			if (I.isActive()) return I.prev();
			(z.isActive() || e || R.prev() === false) && Z().up && X(h, _ - 1);
		}
		function Wt({ skipFragments: e = false } = {}) {
			if (b.hasNavigatedVertically = true, I.isActive()) return I.next();
			(z.isActive() || e || R.next() === false) && Z().down && X(h, _ + 1);
		}
		function Gt({ skipFragments: e = false } = {}) {
			if (I.isActive()) return I.prev();
			if (e || R.prev() === false) {
				if (Z().up) Ut({ skipFragments: e });
				else {
					let n;
					if (n = f.rtl ? t$1(D.wrapper, w$1 + ".future").pop() : t$1(D.wrapper, w$1 + ".past").pop(), n && n.classList.contains("stack")) {
						let e = n.querySelectorAll("section").length - 1 || void 0;
						X(h - 1, e);
					} else f.rtl ? Ht({ skipFragments: e }) : Vt({ skipFragments: e });
				}
			}
		}
		function Kt({ skipFragments: e = false } = {}) {
			if (b.hasNavigatedHorizontally = true, b.hasNavigatedVertically = true, I.isActive()) return I.next();
			if (e || R.next() === false) {
				let t = Z();
				t.down && t.right && f.loop && it() && (t.down = false), t.down ? Wt({ skipFragments: e }) : f.rtl ? Vt({ skipFragments: e }) : Ht({ skipFragments: e });
			}
		}
		function qt(e) {
			f.autoSlideStoppable && zt();
		}
		function Jt(e) {
			let t = e.data;
			if (typeof t == "string" && t.charAt(0) === "{" && t.charAt(t.length - 1) === "}" && (t = JSON.parse(t), t.method && typeof l[t.method] == "function")) {
				if (E$1.test(t.method) === false) {
					let e = l[t.method].apply(l, t.args);
					Xe("callback", {
						method: t.method,
						result: e
					});
				} else console.warn("reveal.js: \"" + t.method + "\" is is blacklisted from the postMessage API");
			}
		}
		function Yt(e) {
			ie === "running" && /section/gi.test(e.target.nodeName) && (ie = "idle", J({
				type: "slidetransitionend",
				data: {
					indexh: h,
					indexv: _,
					previousSlide: v,
					currentSlide: y
				}
			}));
		}
		function Xt(e) {
			let t = o$1(e.target, "a[href^=\"#\"]");
			if (t) {
				let n = t.getAttribute("href"), r = V.getIndicesFromHash(n);
				r && (l.slide(r.h, r.v, r.f), e.preventDefault());
			}
		}
		function Zt(e) {
			Y();
		}
		function Qt(e) {
			document.hidden === false && document.activeElement !== document.body && (typeof document.activeElement.blur == "function" && document.activeElement.blur(), document.body.focus());
		}
		function $t(e) {
			(document.fullscreenElement || document.webkitFullscreenElement) === D.wrapper && (e.stopImmediatePropagation(), setTimeout(() => {
				l.layout(), l.focus.focus();
			}, 1));
		}
		function en(e) {
			ot() && f.loop === false ? (X(0, 0), Bt()) : A ? Bt() : zt();
		}
		let tn = {
			VERSION: Ee$1,
			initialize: ke,
			configure: He,
			destroy: Ge,
			sync: gt,
			syncSlide: _t,
			syncFragments: R.sync.bind(R),
			slide: X,
			left: Vt,
			right: Ht,
			up: Ut,
			down: Wt,
			prev: Gt,
			next: Kt,
			navigateLeft: Vt,
			navigateRight: Ht,
			navigateUp: Ut,
			navigateDown: Wt,
			navigatePrev: Gt,
			navigateNext: Kt,
			navigateFragment: R.goto.bind(R),
			prevFragment: R.prev.bind(R),
			nextFragment: R.next.bind(R),
			on: Ke,
			off: qe,
			addEventListener: Ke,
			removeEventListener: qe,
			layout: Y,
			shuffle: yt,
			availableRoutes: Z,
			availableFragments: R.availableRoutes.bind(R),
			toggleHelp: G.toggleHelp.bind(G),
			toggleOverview: z.toggle.bind(z),
			toggleScrollView: I.toggle.bind(I),
			togglePause: lt,
			toggleAutoSlide: ft,
			toggleJumpToSlide: dt,
			isFirstSlide: at,
			isLastSlide: ot,
			isLastVerticalSlide: it,
			isVerticalSlide: nt,
			isVerticalStack: rt,
			isPaused: ut,
			isAutoSliding: pt,
			isSpeakerNotes: q.isSpeakerNotesWindow.bind(q),
			isOverview: z.isActive.bind(z),
			isFocused: K.isFocused.bind(K),
			isOverlayOpen: G.isOpen.bind(G),
			isScrollView: I.isActive.bind(I),
			isPrintView: L.isActive.bind(L),
			isReady: () => m,
			loadSlide: j.load.bind(j),
			unloadSlide: j.unload.bind(j),
			startEmbeddedContent: () => j.startEmbeddedContent(y),
			stopEmbeddedContent: () => j.stopEmbeddedContent(y, { unloadIframes: false }),
			previewIframe: G.previewIframe.bind(G),
			previewImage: G.previewImage.bind(G),
			previewVideo: G.previewVideo.bind(G),
			showPreview: G.previewIframe.bind(G),
			hidePreview: G.close.bind(G),
			addEventListeners: Ue,
			removeEventListeners: We,
			dispatchEvent: J,
			getState: It,
			setState: Lt,
			getProgress: Tt,
			getIndices: Et,
			getSlidesAttributes: Mt,
			getSlidePastCount: wt,
			getTotalSlides: Nt,
			getSlide: Pt,
			getPreviousSlide: () => v,
			getCurrentSlide: () => y,
			getSlideBackground: Ft,
			getSlideNotes: q.getSlideNotes.bind(q),
			getSlides: Dt,
			getHorizontalSlides: Q,
			getVerticalSlides: Ot,
			hasHorizontalSlides: At,
			hasVerticalSlides: jt,
			hasNavigatedHorizontally: () => b.hasNavigatedHorizontally,
			hasNavigatedVertically: () => b.hasNavigatedVertically,
			shouldAutoAnimateBetween: mt,
			addKeyBinding: B.addKeyBinding.bind(B),
			removeKeyBinding: B.removeKeyBinding.bind(B),
			triggerKey: B.triggerKey.bind(B),
			registerKeyboardShortcut: B.registerKeyboardShortcut.bind(B),
			getComputedSlideSize: $e,
			setCurrentScrollPage: ht,
			removeHiddenSlides: Ne,
			getScale: () => S,
			getConfig: () => f,
			getQueryHash: u$1,
			getSlidePath: V.getHash.bind(V),
			getRevealElement: () => a,
			getSlidesElement: () => D.slides,
			getViewportElement: () => D.viewport,
			getBackgroundsElement: () => F.element,
			registerPlugin: W.registerPlugin.bind(W),
			hasPlugin: W.hasPlugin.bind(W),
			getPlugin: W.getPlugin.bind(W),
			getPlugins: W.getRegisteredPlugins.bind(W)
		};
		return e$1(l, P$1(P$1({}, tn), {}, {
			announceStatus: Ie,
			getStatusText: Le,
			focus: K,
			scroll: I,
			progress: U,
			controls: H,
			location: V,
			overview: z,
			keyboard: B,
			fragments: R,
			backgrounds: F,
			slideContent: j,
			slideNumber: M,
			onUserInput: qt,
			closeOverlay: G.close.bind(G),
			updateSlidesVisibility: Ct,
			layoutSlideContents: Ze,
			transformSlides: Je,
			cueAutoSlide: $,
			cancelAutoSlide: Rt
		})), tn;
	}
	//#endregion
	//#region js/index.ts
	var B$1 = z$1, V$1 = [];
	B$1.initialize = (e) => {
		let t = document.querySelector(".reveal");
		if (!(t instanceof HTMLElement)) throw Error("Unable to find presentation root (<div class=\"reveal\">).");
		return Object.assign(B$1, new z$1(t, e)), V$1.map((e) => e(B$1)), B$1.initialize();
	}, [
		"configure",
		"on",
		"off",
		"addEventListener",
		"removeEventListener",
		"registerPlugin"
	].forEach((e) => {
		B$1[e] = (...t) => {
			V$1.push((n) => n[e].call(null, ...t));
		};
	}), B$1.isReady = () => false, B$1.VERSION = Ee$1;

	//#endregion
	//#region node_modules/marked/lib/marked.esm.js
	function e() {
		return {
			async: false,
			breaks: false,
			extensions: null,
			gfm: true,
			hooks: null,
			pedantic: false,
			renderer: null,
			silent: false,
			tokenizer: null,
			walkTokens: null
		};
	}
	var t = e();
	function n(e) {
		t = e;
	}
	var r = { exec: () => null };
	function i(e, t = "") {
		let n = typeof e == "string" ? e : e.source, r = {
			replace: (e, t) => {
				let i = typeof t == "string" ? t : t.source;
				return i = i.replace(o.caret, "$1"), n = n.replace(e, i), r;
			},
			getRegex: () => new RegExp(n, t)
		};
		return r;
	}
	var a = (() => {
		try {
			return !0;
		} catch {
			return false;
		}
	})(), o = {
		codeRemoveIndent: /^(?: {1,4}| {0,3}\t)/gm,
		outputLinkReplace: /\\([\[\]])/g,
		indentCodeCompensation: /^(\s+)(?:```)/,
		beginningSpace: /^\s+/,
		endingHash: /#$/,
		startingSpaceChar: /^ /,
		endingSpaceChar: / $/,
		nonSpaceChar: /[^ ]/,
		newLineCharGlobal: /\n/g,
		tabCharGlobal: /\t/g,
		multipleSpaceGlobal: /\s+/g,
		blankLine: /^[ \t]*$/,
		doubleBlankLine: /\n[ \t]*\n[ \t]*$/,
		blockquoteStart: /^ {0,3}>/,
		blockquoteSetextReplace: /\n {0,3}((?:=+|-+) *)(?=\n|$)/g,
		blockquoteSetextReplace2: /^ {0,3}>[ \t]?/gm,
		listReplaceNesting: /^ {1,4}(?=( {4})*[^ ])/g,
		listIsTask: /^\[[ xX]\] +\S/,
		listReplaceTask: /^\[[ xX]\] +/,
		listTaskCheckbox: /\[[ xX]\]/,
		anyLine: /\n.*\n/,
		hrefBrackets: /^<(.*)>$/,
		tableDelimiter: /[:|]/,
		tableAlignChars: /^\||\| *$/g,
		tableRowBlankLine: /\n[ \t]*$/,
		tableAlignRight: /^ *-+: *$/,
		tableAlignCenter: /^ *:-+: *$/,
		tableAlignLeft: /^ *:-+ *$/,
		startATag: /^<a /i,
		endATag: /^<\/a>/i,
		startPreScriptTag: /^<(pre|code|kbd|script)(\s|>)/i,
		endPreScriptTag: /^<\/(pre|code|kbd|script)(\s|>)/i,
		startAngleBracket: /^</,
		endAngleBracket: />$/,
		pedanticHrefTitle: /^([^'"]*[^\s])\s+(['"])(.*)\2/,
		unicodeAlphaNumeric: /[\p{L}\p{N}]/u,
		escapeTest: /[&<>"']/,
		escapeReplace: /[&<>"']/g,
		escapeTestNoEncode: /[<>"']|&(?!(#\d{1,7}|#[Xx][a-fA-F0-9]{1,6}|\w+);)/,
		escapeReplaceNoEncode: /[<>"']|&(?!(#\d{1,7}|#[Xx][a-fA-F0-9]{1,6}|\w+);)/g,
		caret: /(^|[^\[])\^/g,
		percentDecode: /%25/g,
		findPipe: /\|/g,
		splitPipe: / \|/,
		slashPipe: /\\\|/g,
		carriageReturn: /\r\n|\r/g,
		spaceLine: /^ +$/gm,
		notSpaceStart: /^\S*/,
		endingNewline: /\n$/,
		listItemRegex: (e) => RegExp(`^( {0,3}${e})((?:[	 ][^\\n]*)?(?:\\n|$))`),
		nextBulletRegex: (e) => RegExp(`^ {0,${Math.min(3, e - 1)}}(?:[*+-]|\\d{1,9}[.)])((?:[ 	][^\\n]*)?(?:\\n|$))`),
		hrRegex: (e) => RegExp(`^ {0,${Math.min(3, e - 1)}}((?:- *){3,}|(?:_ *){3,}|(?:\\* *){3,})(?:\\n+|$)`),
		fencesBeginRegex: (e) => RegExp(`^ {0,${Math.min(3, e - 1)}}(?:\`\`\`|~~~)`),
		headingBeginRegex: (e) => RegExp(`^ {0,${Math.min(3, e - 1)}}#`),
		htmlBeginRegex: (e) => RegExp(`^ {0,${Math.min(3, e - 1)}}<(?:[a-z].*>|!--)`, "i"),
		blockquoteBeginRegex: (e) => RegExp(`^ {0,${Math.min(3, e - 1)}}>`)
	}, s = /^(?:[ \t]*(?:\n|$))+/, c = /^((?: {4}| {0,3}\t)[^\n]+(?:\n(?:[ \t]*(?:\n|$))*)?)+/, l = /^ {0,3}(`{3,}(?=[^`\n]*(?:\n|$))|~{3,})([^\n]*)(?:\n|$)(?:|([\s\S]*?)(?:\n|$))(?: {0,3}\1[~`]* *(?=\n|$)|$)/, u = /^ {0,3}((?:-[\t ]*){3,}|(?:_[ \t]*){3,}|(?:\*[ \t]*){3,})(?:\n+|$)/, d = /^ {0,3}(#{1,6})(?=\s|$)(.*)(?:\n+|$)/, f = / {0,3}(?:[*+-]|\d{1,9}[.)])/, p = /^(?!bull |blockCode|fences|blockquote|heading|html|table)((?:.|\n(?!\s*?\n|bull |blockCode|fences|blockquote|heading|html|table))+?)\n {0,3}(=+|-+) *(?:\n+|$)/, m = i(p).replace(/bull/g, f).replace(/blockCode/g, /(?: {4}| {0,3}\t)/).replace(/fences/g, / {0,3}(?:`{3,}|~{3,})/).replace(/blockquote/g, / {0,3}>/).replace(/heading/g, / {0,3}#{1,6}/).replace(/html/g, / {0,3}<[^\n>]+>\n/).replace(/\|table/g, "").getRegex(), ee = i(p).replace(/bull/g, f).replace(/blockCode/g, /(?: {4}| {0,3}\t)/).replace(/fences/g, / {0,3}(?:`{3,}|~{3,})/).replace(/blockquote/g, / {0,3}>/).replace(/heading/g, / {0,3}#{1,6}/).replace(/html/g, / {0,3}<[^\n>]+>\n/).replace(/table/g, / {0,3}\|?(?:[:\- ]*\|)+[\:\- ]*\n/).getRegex(), h = /^([^\n]+(?:\n(?!hr|heading|lheading|blockquote|fences|list|html|table| +\n)[^\n]+)*)/, te = /^[^\n]+/, g = /(?!\s*\])(?:\\[\s\S]|[^\[\]\\])+/, ne = i(/^ {0,3}\[(label)\]: *(?:\n[ \t]*)?([^<\s][^\s]*|<.*?>)(?:(?: +(?:\n[ \t]*)?| *\n[ \t]*)(title))? *(?:\n+|$)/).replace("label", g).replace("title", /(?:"(?:\\"?|[^"\\])*"|'[^'\n]*(?:\n[^'\n]+)*\n?'|\([^()]*\))/).getRegex(), re = i(/^(bull)([ \t][^\n]+?)?(?:\n|$)/).replace(/bull/g, f).getRegex(), _ = "address|article|aside|base|basefont|blockquote|body|caption|center|col|colgroup|dd|details|dialog|dir|div|dl|dt|fieldset|figcaption|figure|footer|form|frame|frameset|h[1-6]|head|header|hr|html|iframe|legend|li|link|main|menu|menuitem|meta|nav|noframes|ol|optgroup|option|p|param|search|section|summary|table|tbody|td|tfoot|th|thead|title|tr|track|ul", v = /<!--(?:-?>|[\s\S]*?(?:-->|$))/, y = i("^ {0,3}(?:<(script|pre|style|textarea)[\\s>][\\s\\S]*?(?:</\\1>[^\\n]*\\n+|$)|comment[^\\n]*(\\n+|$)|<\\?[\\s\\S]*?(?:\\?>\\n*|$)|<![A-Z][\\s\\S]*?(?:>\\n*|$)|<!\\[CDATA\\[[\\s\\S]*?(?:\\]\\]>\\n*|$)|</?(tag)(?: +|\\n|/?>)[\\s\\S]*?(?:(?:\\n[ 	]*)+\\n|$)|<(?!script|pre|style|textarea)([a-z][\\w-]*)(?:attribute)*? */?>(?=[ \\t]*(?:\\n|$))[\\s\\S]*?(?:(?:\\n[ 	]*)+\\n|$)|</(?!script|pre|style|textarea)[a-z][\\w-]*\\s*>(?=[ \\t]*(?:\\n|$))[\\s\\S]*?(?:(?:\\n[ 	]*)+\\n|$))", "i").replace("comment", v).replace("tag", _).replace("attribute", / +[a-zA-Z:_][\w.:-]*(?: *= *"[^"\n]*"| *= *'[^'\n]*'| *= *[^\s"'=<>`]+)?/).getRegex(), b = i(h).replace("hr", u).replace("heading", " {0,3}#{1,6}(?:\\s|$)").replace("|lheading", "").replace("|table", "").replace("blockquote", " {0,3}>").replace("fences", " {0,3}(?:`{3,}(?=[^`\\n]*\\n)|~{3,})[^\\n]*\\n").replace("list", " {0,3}(?:[*+-]|1[.)])[ \\t]").replace("html", "</?(?:tag)(?: +|\\n|/?>)|<(?:script|pre|style|textarea|!--)").replace("tag", _).getRegex(), x = {
		blockquote: i(/^( {0,3}> ?(paragraph|[^\n]*)(?:\n|$))+/).replace("paragraph", b).getRegex(),
		code: c,
		def: ne,
		fences: l,
		heading: d,
		hr: u,
		html: y,
		lheading: m,
		list: re,
		newline: s,
		paragraph: b,
		table: r,
		text: te
	}, S = i("^ *([^\\n ].*)\\n {0,3}((?:\\| *)?:?-+:? *(?:\\| *:?-+:? *)*(?:\\| *)?)(?:\\n((?:(?! *\\n|hr|heading|blockquote|code|fences|list|html).*(?:\\n|$))*)\\n*|$)").replace("hr", u).replace("heading", " {0,3}#{1,6}(?:\\s|$)").replace("blockquote", " {0,3}>").replace("code", "(?: {4}| {0,3}	)[^\\n]").replace("fences", " {0,3}(?:`{3,}(?=[^`\\n]*\\n)|~{3,})[^\\n]*\\n").replace("list", " {0,3}(?:[*+-]|1[.)])[ \\t]").replace("html", "</?(?:tag)(?: +|\\n|/?>)|<(?:script|pre|style|textarea|!--)").replace("tag", _).getRegex(), ie = {
		...x,
		lheading: ee,
		table: S,
		paragraph: i(h).replace("hr", u).replace("heading", " {0,3}#{1,6}(?:\\s|$)").replace("|lheading", "").replace("table", S).replace("blockquote", " {0,3}>").replace("fences", " {0,3}(?:`{3,}(?=[^`\\n]*\\n)|~{3,})[^\\n]*\\n").replace("list", " {0,3}(?:[*+-]|1[.)])[ \\t]").replace("html", "</?(?:tag)(?: +|\\n|/?>)|<(?:script|pre|style|textarea|!--)").replace("tag", _).getRegex()
	}, ae = {
		...x,
		html: i("^ *(?:comment *(?:\\n|\\s*$)|<(tag)[\\s\\S]+?</\\1> *(?:\\n{2,}|\\s*$)|<tag(?:\"[^\"]*\"|'[^']*'|\\s[^'\"/>\\s]*)*?/?> *(?:\\n{2,}|\\s*$))").replace("comment", v).replace(/tag/g, "(?!(?:a|em|strong|small|s|cite|q|dfn|abbr|data|time|code|var|samp|kbd|sub|sup|i|b|u|mark|ruby|rt|rp|bdi|bdo|span|br|wbr|ins|del|img)\\b)\\w+(?!:|[^\\w\\s@]*@)\\b").getRegex(),
		def: /^ *\[([^\]]+)\]: *<?([^\s>]+)>?(?: +(["(][^\n]+[")]))? *(?:\n+|$)/,
		heading: /^(#{1,6})(.*)(?:\n+|$)/,
		fences: r,
		lheading: /^(.+?)\n {0,3}(=+|-+) *(?:\n+|$)/,
		paragraph: i(h).replace("hr", u).replace("heading", " *#{1,6} *[^\n]").replace("lheading", m).replace("|table", "").replace("blockquote", " {0,3}>").replace("|fences", "").replace("|list", "").replace("|html", "").replace("|tag", "").getRegex()
	}, oe = /^\\([!"#$%&'()*+,\-./:;<=>?@\[\]\\^_`{|}~])/, C = /^(`+)([^`]|[^`][\s\S]*?[^`])\1(?!`)/, w = /^( {2,}|\\)\n(?!\s*$)/, se = /^(`+|[^`])(?:(?= {2,}\n)|[\s\S]*?(?:(?=[\\<!\[`*_]|\b_|$)|[^ ](?= {2,}\n)))/, T = /[\p{P}\p{S}]/u, E = /[\s\p{P}\p{S}]/u, D = /[^\s\p{P}\p{S}]/u, ce = i(/^((?![*_])punctSpace)/, "u").replace(/punctSpace/g, E).getRegex(), O = /(?!~)[\p{P}\p{S}]/u, le = /(?!~)[\s\p{P}\p{S}]/u, ue = /(?:[^\s\p{P}\p{S}]|~)/u, de = i(/link|precode-code|html/, "g").replace("link", /\[(?:[^\[\]`]|(?<a>`+)[^`]+\k<a>(?!`))*?\]\((?:\\[\s\S]|[^\\\(\)]|\((?:\\[\s\S]|[^\\\(\)])*\))*\)/).replace("precode-", a ? "(?<!`)()" : "(^^|[^`])").replace("code", /(?<b>`+)[^`]+\k<b>(?!`)/).replace("html", /<(?! )[^<>]*?>/).getRegex(), k = /^(?:\*+(?:((?!\*)punct)|([^\s*]))?)|^_+(?:((?!_)punct)|([^\s_]))?/, fe = i(k, "u").replace(/punct/g, T).getRegex(), pe = i(k, "u").replace(/punct/g, O).getRegex(), A = "^[^_*]*?__[^_*]*?\\*[^_*]*?(?=__)|[^*]+(?=[^*])|(?!\\*)punct(\\*+)(?=[\\s]|$)|notPunctSpace(\\*+)(?!\\*)(?=punctSpace|$)|(?!\\*)punctSpace(\\*+)(?=notPunctSpace)|[\\s](\\*+)(?!\\*)(?=punct)|(?!\\*)punct(\\*+)(?!\\*)(?=punct)|notPunctSpace(\\*+)(?=notPunctSpace)", me = i(A, "gu").replace(/notPunctSpace/g, D).replace(/punctSpace/g, E).replace(/punct/g, T).getRegex(), he = i(A, "gu").replace(/notPunctSpace/g, ue).replace(/punctSpace/g, le).replace(/punct/g, O).getRegex(), ge = i("^[^_*]*?\\*\\*[^_*]*?_[^_*]*?(?=\\*\\*)|[^_]+(?=[^_])|(?!_)punct(_+)(?=[\\s]|$)|notPunctSpace(_+)(?!_)(?=punctSpace|$)|(?!_)punctSpace(_+)(?=notPunctSpace)|[\\s](_+)(?!_)(?=punct)|(?!_)punct(_+)(?!_)(?=punct)", "gu").replace(/notPunctSpace/g, D).replace(/punctSpace/g, E).replace(/punct/g, T).getRegex(), _e = i(/^~~?(?:((?!~)punct)|[^\s~])/, "u").replace(/punct/g, T).getRegex(), ve = i("^[^~]+(?=[^~])|(?!~)punct(~~?)(?=[\\s]|$)|notPunctSpace(~~?)(?!~)(?=punctSpace|$)|(?!~)punctSpace(~~?)(?=notPunctSpace)|[\\s](~~?)(?!~)(?=punct)|(?!~)punct(~~?)(?!~)(?=punct)|notPunctSpace(~~?)(?=notPunctSpace)", "gu").replace(/notPunctSpace/g, D).replace(/punctSpace/g, E).replace(/punct/g, T).getRegex(), ye = i(/\\(punct)/, "gu").replace(/punct/g, T).getRegex(), be = i(/^<(scheme:[^\s\x00-\x1f<>]*|email)>/).replace("scheme", /[a-zA-Z][a-zA-Z0-9+.-]{1,31}/).replace("email", /[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+(@)[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)+(?![-_])/).getRegex(), xe = i(v).replace("(?:-->|$)", "-->").getRegex(), j = i("^comment|^</[a-zA-Z][\\w:-]*\\s*>|^<[a-zA-Z][\\w-]*(?:attribute)*?\\s*/?>|^<\\?[\\s\\S]*?\\?>|^<![a-zA-Z]+\\s[\\s\\S]*?>|^<!\\[CDATA\\[[\\s\\S]*?\\]\\]>").replace("comment", xe).replace("attribute", /\s+[a-zA-Z:_][\w.:-]*(?:\s*=\s*"[^"]*"|\s*=\s*'[^']*'|\s*=\s*[^\s"'=<>`]+)?/).getRegex(), M = /(?:\[(?:\\[\s\S]|[^\[\]\\])*\]|\\[\s\S]|`+(?!`)[^`]*?`+(?!`)|``+(?=\])|[^\[\]\\`])*?/, Se = i(/^!?\[(label)\]\(\s*(href)(?:(?:[ \t]+(?:\n[ \t]*)?|\n[ \t]*)(title))?\s*\)/).replace("label", M).replace("href", /<(?:\\.|[^\n<>\\])+>|[^ \t\n\x00-\x1f]*/).replace("title", /"(?:\\"?|[^"\\])*"|'(?:\\'?|[^'\\])*'|\((?:\\\)?|[^)\\])*\)/).getRegex(), N = i(/^!?\[(label)\]\[(ref)\]/).replace("label", M).replace("ref", g).getRegex(), P = i(/^!?\[(ref)\](?:\[\])?/).replace("ref", g).getRegex(), Ce = i("reflink|nolink(?!\\()", "g").replace("reflink", N).replace("nolink", P).getRegex(), F = /[hH][tT][tT][pP][sS]?|[fF][tT][pP]/, I = {
		_backpedal: r,
		anyPunctuation: ye,
		autolink: be,
		blockSkip: de,
		br: w,
		code: C,
		del: r,
		delLDelim: r,
		delRDelim: r,
		emStrongLDelim: fe,
		emStrongRDelimAst: me,
		emStrongRDelimUnd: ge,
		escape: oe,
		link: Se,
		nolink: P,
		punctuation: ce,
		reflink: N,
		reflinkSearch: Ce,
		tag: j,
		text: se,
		url: r
	}, we = {
		...I,
		link: i(/^!?\[(label)\]\((.*?)\)/).replace("label", M).getRegex(),
		reflink: i(/^!?\[(label)\]\s*\[([^\]]*)\]/).replace("label", M).getRegex()
	}, L = {
		...I,
		emStrongRDelimAst: he,
		emStrongLDelim: pe,
		delLDelim: _e,
		delRDelim: ve,
		url: i(/^((?:protocol):\/\/|www\.)(?:[a-zA-Z0-9\-]+\.?)+[^\s<]*|^email/).replace("protocol", F).replace("email", /[A-Za-z0-9._+-]+(@)[a-zA-Z0-9-_]+(?:\.[a-zA-Z0-9-_]*[a-zA-Z0-9])+(?![-_])/).getRegex(),
		_backpedal: /(?:[^?!.,:;*_'"~()&]+|\([^)]*\)|&(?![a-zA-Z0-9]+;$)|[?!.,:;*_'"~)]+(?!$))+/,
		del: /^(~~?)(?=[^\s~])((?:\\[\s\S]|[^\\])*?(?:\\[\s\S]|[^\s~\\]))\1(?=[^~]|$)/,
		text: i(/^([`~]+|[^`~])(?:(?= {2,}\n)|(?=[a-zA-Z0-9.!#$%&'*+\/=?_`{\|}~-]+@)|[\s\S]*?(?:(?=[\\<!\[`*~_]|\b_|protocol:\/\/|www\.|$)|[^ ](?= {2,}\n)|[^a-zA-Z0-9.!#$%&'*+\/=?_`{\|}~-](?=[a-zA-Z0-9.!#$%&'*+\/=?_`{\|}~-]+@)))/).replace("protocol", F).getRegex()
	}, Te = {
		...L,
		br: i(w).replace("{2,}", "*").getRegex(),
		text: i(L.text).replace("\\b_", "\\b_| {2,}\\n").replace(/\{2,\}/g, "*").getRegex()
	}, R = {
		normal: x,
		gfm: ie,
		pedantic: ae
	}, z = {
		normal: I,
		gfm: L,
		breaks: Te,
		pedantic: we
	}, Ee = {
		"&": "&amp;",
		"<": "&lt;",
		">": "&gt;",
		"\"": "&quot;",
		"'": "&#39;"
	}, B = (e) => Ee[e];
	function V(e, t) {
		if (t) {
			if (o.escapeTest.test(e)) return e.replace(o.escapeReplace, B);
		} else if (o.escapeTestNoEncode.test(e)) return e.replace(o.escapeReplaceNoEncode, B);
		return e;
	}
	function H(e) {
		try {
			e = encodeURI(e).replace(o.percentDecode, "%");
		} catch {
			return null;
		}
		return e;
	}
	function U(e, t) {
		let n = e.replace(o.findPipe, (e, t, n) => {
			let r = false, i = t;
			for (; --i >= 0 && n[i] === "\\";) r = !r;
			return r ? "|" : " |";
		}).split(o.splitPipe), r = 0;
		if (n[0].trim() || n.shift(), n.length > 0 && !n.at(-1)?.trim() && n.pop(), t) {
			if (n.length > t) n.splice(t);
			else for (; n.length < t;) n.push("");
		}
		for (; r < n.length; r++) n[r] = n[r].trim().replace(o.slashPipe, "|");
		return n;
	}
	function W(e, t, n) {
		let r = e.length;
		if (r === 0) return "";
		let i = 0;
		for (; i < r;) {
			let a = e.charAt(r - i - 1);
			if (a === t && true) i++;
			else break;
		}
		return e.slice(0, r - i);
	}
	function De(e, t) {
		if (e.indexOf(t[1]) === -1) return -1;
		let n = 0;
		for (let r = 0; r < e.length; r++) if (e[r] === "\\") r++;
		else if (e[r] === t[0]) n++;
		else if (e[r] === t[1] && (n--, n < 0)) return r;
		return n > 0 ? -2 : -1;
	}
	function Oe(e, t = 0) {
		let n = t, r = "";
		for (let t of e) if (t === "	") {
			let e = 4 - n % 4;
			r += " ".repeat(e), n += e;
		} else r += t, n++;
		return r;
	}
	function G(e, t, n, r, i) {
		let a = t.href, o = t.title || null, s = e[1].replace(i.other.outputLinkReplace, "$1");
		r.state.inLink = true;
		let c = {
			type: e[0].charAt(0) === "!" ? "image" : "link",
			raw: n,
			href: a,
			title: o,
			text: s,
			tokens: r.inlineTokens(s)
		};
		return r.state.inLink = false, c;
	}
	function ke(e, t, n) {
		let r = e.match(n.other.indentCodeCompensation);
		if (r === null) return t;
		let i = r[1];
		return t.split("\n").map((e) => {
			let t = e.match(n.other.beginningSpace);
			if (t === null) return e;
			let [r] = t;
			return r.length >= i.length ? e.slice(i.length) : e;
		}).join("\n");
	}
	var K = class {
		options;
		rules;
		lexer;
		constructor(e) {
			this.options = e || t;
		}
		space(e) {
			let t = this.rules.block.newline.exec(e);
			if (t && t[0].length > 0) return {
				type: "space",
				raw: t[0]
			};
		}
		code(e) {
			let t = this.rules.block.code.exec(e);
			if (t) {
				let e = t[0].replace(this.rules.other.codeRemoveIndent, "");
				return {
					type: "code",
					raw: t[0],
					codeBlockStyle: "indented",
					text: this.options.pedantic ? e : W(e, "\n")
				};
			}
		}
		fences(e) {
			let t = this.rules.block.fences.exec(e);
			if (t) {
				let e = t[0], n = ke(e, t[3] || "", this.rules);
				return {
					type: "code",
					raw: e,
					lang: t[2] ? t[2].trim().replace(this.rules.inline.anyPunctuation, "$1") : t[2],
					text: n
				};
			}
		}
		heading(e) {
			let t = this.rules.block.heading.exec(e);
			if (t) {
				let e = t[2].trim();
				if (this.rules.other.endingHash.test(e)) {
					let t = W(e, "#");
					(this.options.pedantic || !t || this.rules.other.endingSpaceChar.test(t)) && (e = t.trim());
				}
				return {
					type: "heading",
					raw: t[0],
					depth: t[1].length,
					text: e,
					tokens: this.lexer.inline(e)
				};
			}
		}
		hr(e) {
			let t = this.rules.block.hr.exec(e);
			if (t) return {
				type: "hr",
				raw: W(t[0], "\n")
			};
		}
		blockquote(e) {
			let t = this.rules.block.blockquote.exec(e);
			if (t) {
				let e = W(t[0], "\n").split("\n"), n = "", r = "", i = [];
				for (; e.length > 0;) {
					let t = false, a = [], o;
					for (o = 0; o < e.length; o++) if (this.rules.other.blockquoteStart.test(e[o])) a.push(e[o]), t = true;
					else if (!t) a.push(e[o]);
					else break;
					e = e.slice(o);
					let s = a.join("\n"), c = s.replace(this.rules.other.blockquoteSetextReplace, "\n    $1").replace(this.rules.other.blockquoteSetextReplace2, "");
					n = n ? `${n}
${s}` : s, r = r ? `${r}
${c}` : c;
					let l = this.lexer.state.top;
					if (this.lexer.state.top = true, this.lexer.blockTokens(c, i, true), this.lexer.state.top = l, e.length === 0) break;
					let u = i.at(-1);
					if (u?.type === "code") break;
					if (u?.type === "blockquote") {
						let t = u, a = t.raw + "\n" + e.join("\n"), o = this.blockquote(a);
						i[i.length - 1] = o, n = n.substring(0, n.length - t.raw.length) + o.raw, r = r.substring(0, r.length - t.text.length) + o.text;
						break;
					}
					if (u?.type === "list") {
						let t = u, a = t.raw + "\n" + e.join("\n"), o = this.list(a);
						i[i.length - 1] = o, n = n.substring(0, n.length - u.raw.length) + o.raw, r = r.substring(0, r.length - t.raw.length) + o.raw, e = a.substring(i.at(-1).raw.length).split("\n");
						continue;
					}
				}
				return {
					type: "blockquote",
					raw: n,
					tokens: i,
					text: r
				};
			}
		}
		list(e) {
			let t = this.rules.block.list.exec(e);
			if (t) {
				let n = t[1].trim(), r = n.length > 1, i = {
					type: "list",
					raw: "",
					ordered: r,
					start: r ? +n.slice(0, -1) : "",
					loose: false,
					items: []
				};
				n = r ? `\\d{1,9}\\${n.slice(-1)}` : `\\${n}`, this.options.pedantic && (n = r ? n : "[*+-]");
				let a = this.rules.other.listItemRegex(n), o = false;
				for (; e;) {
					let n = false, r = "", s = "";
					if (!(t = a.exec(e)) || this.rules.block.hr.test(e)) break;
					r = t[0], e = e.substring(r.length);
					let c = Oe(t[2].split("\n", 1)[0], t[1].length), l = e.split("\n", 1)[0], u = !c.trim(), d = 0;
					if (this.options.pedantic ? (d = 2, s = c.trimStart()) : u ? d = t[1].length + 1 : (d = c.search(this.rules.other.nonSpaceChar), d = d > 4 ? 1 : d, s = c.slice(d), d += t[1].length), u && this.rules.other.blankLine.test(l) && (r += l + "\n", e = e.substring(l.length + 1), n = true), !n) {
						let t = this.rules.other.nextBulletRegex(d), n = this.rules.other.hrRegex(d), i = this.rules.other.fencesBeginRegex(d), a = this.rules.other.headingBeginRegex(d), o = this.rules.other.htmlBeginRegex(d), f = this.rules.other.blockquoteBeginRegex(d);
						for (; e;) {
							let p = e.split("\n", 1)[0], m;
							if (l = p, this.options.pedantic ? (l = l.replace(this.rules.other.listReplaceNesting, "  "), m = l) : m = l.replace(this.rules.other.tabCharGlobal, "    "), i.test(l) || a.test(l) || o.test(l) || f.test(l) || t.test(l) || n.test(l)) break;
							if (m.search(this.rules.other.nonSpaceChar) >= d || !l.trim()) s += "\n" + m.slice(d);
							else {
								if (u || c.replace(this.rules.other.tabCharGlobal, "    ").search(this.rules.other.nonSpaceChar) >= 4 || i.test(c) || a.test(c) || n.test(c)) break;
								s += "\n" + l;
							}
							u = !l.trim(), r += p + "\n", e = e.substring(p.length + 1), c = m.slice(d);
						}
					}
					i.loose || (o ? i.loose = true : this.rules.other.doubleBlankLine.test(r) && (o = true)), i.items.push({
						type: "list_item",
						raw: r,
						task: !!this.options.gfm && this.rules.other.listIsTask.test(s),
						loose: false,
						text: s,
						tokens: []
					}), i.raw += r;
				}
				let s = i.items.at(-1);
				if (s) s.raw = s.raw.trimEnd(), s.text = s.text.trimEnd();
				else return;
				i.raw = i.raw.trimEnd();
				for (let e of i.items) {
					if (this.lexer.state.top = false, e.tokens = this.lexer.blockTokens(e.text, []), e.task) {
						if (e.text = e.text.replace(this.rules.other.listReplaceTask, ""), e.tokens[0]?.type === "text" || e.tokens[0]?.type === "paragraph") {
							e.tokens[0].raw = e.tokens[0].raw.replace(this.rules.other.listReplaceTask, ""), e.tokens[0].text = e.tokens[0].text.replace(this.rules.other.listReplaceTask, "");
							for (let e = this.lexer.inlineQueue.length - 1; e >= 0; e--) if (this.rules.other.listIsTask.test(this.lexer.inlineQueue[e].src)) {
								this.lexer.inlineQueue[e].src = this.lexer.inlineQueue[e].src.replace(this.rules.other.listReplaceTask, "");
								break;
							}
						}
						let t = this.rules.other.listTaskCheckbox.exec(e.raw);
						if (t) {
							let n = {
								type: "checkbox",
								raw: t[0] + " ",
								checked: t[0] !== "[ ]"
							};
							e.checked = n.checked, i.loose ? e.tokens[0] && ["paragraph", "text"].includes(e.tokens[0].type) && "tokens" in e.tokens[0] && e.tokens[0].tokens ? (e.tokens[0].raw = n.raw + e.tokens[0].raw, e.tokens[0].text = n.raw + e.tokens[0].text, e.tokens[0].tokens.unshift(n)) : e.tokens.unshift({
								type: "paragraph",
								raw: n.raw,
								text: n.raw,
								tokens: [n]
							}) : e.tokens.unshift(n);
						}
					}
					if (!i.loose) {
						let t = e.tokens.filter((e) => e.type === "space");
						i.loose = t.length > 0 && t.some((e) => this.rules.other.anyLine.test(e.raw));
					}
				}
				if (i.loose) for (let e of i.items) {
					e.loose = true;
					for (let t of e.tokens) t.type === "text" && (t.type = "paragraph");
				}
				return i;
			}
		}
		html(e) {
			let t = this.rules.block.html.exec(e);
			if (t) return {
				type: "html",
				block: true,
				raw: t[0],
				pre: t[1] === "pre" || t[1] === "script" || t[1] === "style",
				text: t[0]
			};
		}
		def(e) {
			let t = this.rules.block.def.exec(e);
			if (t) {
				let e = t[1].toLowerCase().replace(this.rules.other.multipleSpaceGlobal, " "), n = t[2] ? t[2].replace(this.rules.other.hrefBrackets, "$1").replace(this.rules.inline.anyPunctuation, "$1") : "", r = t[3] ? t[3].substring(1, t[3].length - 1).replace(this.rules.inline.anyPunctuation, "$1") : t[3];
				return {
					type: "def",
					tag: e,
					raw: t[0],
					href: n,
					title: r
				};
			}
		}
		table(e) {
			let t = this.rules.block.table.exec(e);
			if (!t || !this.rules.other.tableDelimiter.test(t[2])) return;
			let n = U(t[1]), r = t[2].replace(this.rules.other.tableAlignChars, "").split("|"), i = t[3]?.trim() ? t[3].replace(this.rules.other.tableRowBlankLine, "").split("\n") : [], a = {
				type: "table",
				raw: t[0],
				header: [],
				align: [],
				rows: []
			};
			if (n.length === r.length) {
				for (let e of r) this.rules.other.tableAlignRight.test(e) ? a.align.push("right") : this.rules.other.tableAlignCenter.test(e) ? a.align.push("center") : this.rules.other.tableAlignLeft.test(e) ? a.align.push("left") : a.align.push(null);
				for (let e = 0; e < n.length; e++) a.header.push({
					text: n[e],
					tokens: this.lexer.inline(n[e]),
					header: true,
					align: a.align[e]
				});
				for (let e of i) a.rows.push(U(e, a.header.length).map((e, t) => ({
					text: e,
					tokens: this.lexer.inline(e),
					header: false,
					align: a.align[t]
				})));
				return a;
			}
		}
		lheading(e) {
			let t = this.rules.block.lheading.exec(e);
			if (t) {
				let e = t[1].trim();
				return {
					type: "heading",
					raw: t[0],
					depth: t[2].charAt(0) === "=" ? 1 : 2,
					text: e,
					tokens: this.lexer.inline(e)
				};
			}
		}
		paragraph(e) {
			let t = this.rules.block.paragraph.exec(e);
			if (t) {
				let e = t[1].charAt(t[1].length - 1) === "\n" ? t[1].slice(0, -1) : t[1];
				return {
					type: "paragraph",
					raw: t[0],
					text: e,
					tokens: this.lexer.inline(e)
				};
			}
		}
		text(e) {
			let t = this.rules.block.text.exec(e);
			if (t) return {
				type: "text",
				raw: t[0],
				text: t[0],
				tokens: this.lexer.inline(t[0])
			};
		}
		escape(e) {
			let t = this.rules.inline.escape.exec(e);
			if (t) return {
				type: "escape",
				raw: t[0],
				text: t[1]
			};
		}
		tag(e) {
			let t = this.rules.inline.tag.exec(e);
			if (t) return !this.lexer.state.inLink && this.rules.other.startATag.test(t[0]) ? this.lexer.state.inLink = true : this.lexer.state.inLink && this.rules.other.endATag.test(t[0]) && (this.lexer.state.inLink = false), !this.lexer.state.inRawBlock && this.rules.other.startPreScriptTag.test(t[0]) ? this.lexer.state.inRawBlock = true : this.lexer.state.inRawBlock && this.rules.other.endPreScriptTag.test(t[0]) && (this.lexer.state.inRawBlock = false), {
				type: "html",
				raw: t[0],
				inLink: this.lexer.state.inLink,
				inRawBlock: this.lexer.state.inRawBlock,
				block: false,
				text: t[0]
			};
		}
		link(e) {
			let t = this.rules.inline.link.exec(e);
			if (t) {
				let e = t[2].trim();
				if (!this.options.pedantic && this.rules.other.startAngleBracket.test(e)) {
					if (!this.rules.other.endAngleBracket.test(e)) return;
					let t = W(e.slice(0, -1), "\\");
					if ((e.length - t.length) % 2 == 0) return;
				} else {
					let e = De(t[2], "()");
					if (e === -2) return;
					if (e > -1) {
						let n = (t[0].indexOf("!") === 0 ? 5 : 4) + t[1].length + e;
						t[2] = t[2].substring(0, e), t[0] = t[0].substring(0, n).trim(), t[3] = "";
					}
				}
				let n = t[2], r = "";
				if (this.options.pedantic) {
					let e = this.rules.other.pedanticHrefTitle.exec(n);
					e && (n = e[1], r = e[3]);
				} else r = t[3] ? t[3].slice(1, -1) : "";
				return n = n.trim(), this.rules.other.startAngleBracket.test(n) && (n = this.options.pedantic && !this.rules.other.endAngleBracket.test(e) ? n.slice(1) : n.slice(1, -1)), G(t, {
					href: n && n.replace(this.rules.inline.anyPunctuation, "$1"),
					title: r && r.replace(this.rules.inline.anyPunctuation, "$1")
				}, t[0], this.lexer, this.rules);
			}
		}
		reflink(e, t) {
			let n;
			if ((n = this.rules.inline.reflink.exec(e)) || (n = this.rules.inline.nolink.exec(e))) {
				let e = t[(n[2] || n[1]).replace(this.rules.other.multipleSpaceGlobal, " ").toLowerCase()];
				if (!e) {
					let e = n[0].charAt(0);
					return {
						type: "text",
						raw: e,
						text: e
					};
				}
				return G(n, e, n[0], this.lexer, this.rules);
			}
		}
		emStrong(e, t, n = "") {
			let r = this.rules.inline.emStrongLDelim.exec(e);
			if (!(!r || !r[1] && !r[2] && !r[3] && !r[4] || r[4] && n.match(this.rules.other.unicodeAlphaNumeric)) && (!(r[1] || r[3]) || !n || this.rules.inline.punctuation.exec(n))) {
				let n = [...r[0]].length - 1, i, a, o = n, s = 0, c = r[0][0] === "*" ? this.rules.inline.emStrongRDelimAst : this.rules.inline.emStrongRDelimUnd;
				for (c.lastIndex = 0, t = t.slice(-1 * e.length + n); (r = c.exec(t)) != null;) {
					if (i = r[1] || r[2] || r[3] || r[4] || r[5] || r[6], !i) continue;
					if (a = [...i].length, r[3] || r[4]) {
						o += a;
						continue;
					}
					if ((r[5] || r[6]) && n % 3 && !((n + a) % 3)) {
						s += a;
						continue;
					}
					if (o -= a, o > 0) continue;
					a = Math.min(a, a + o + s);
					let t = [...r[0]][0].length, c = e.slice(0, n + r.index + t + a);
					if (Math.min(n, a) % 2) {
						let e = c.slice(1, -1);
						return {
							type: "em",
							raw: c,
							text: e,
							tokens: this.lexer.inlineTokens(e)
						};
					}
					let l = c.slice(2, -2);
					return {
						type: "strong",
						raw: c,
						text: l,
						tokens: this.lexer.inlineTokens(l)
					};
				}
			}
		}
		codespan(e) {
			let t = this.rules.inline.code.exec(e);
			if (t) {
				let e = t[2].replace(this.rules.other.newLineCharGlobal, " "), n = this.rules.other.nonSpaceChar.test(e), r = this.rules.other.startingSpaceChar.test(e) && this.rules.other.endingSpaceChar.test(e);
				return n && r && (e = e.substring(1, e.length - 1)), {
					type: "codespan",
					raw: t[0],
					text: e
				};
			}
		}
		br(e) {
			let t = this.rules.inline.br.exec(e);
			if (t) return {
				type: "br",
				raw: t[0]
			};
		}
		del(e, t, n = "") {
			let r = this.rules.inline.delLDelim.exec(e);
			if (r && (!r[1] || !n || this.rules.inline.punctuation.exec(n))) {
				let n = [...r[0]].length - 1, i, a, o = n, s = this.rules.inline.delRDelim;
				for (s.lastIndex = 0, t = t.slice(-1 * e.length + n); (r = s.exec(t)) != null;) {
					if (i = r[1] || r[2] || r[3] || r[4] || r[5] || r[6], !i || (a = [...i].length, a !== n)) continue;
					if (r[3] || r[4]) {
						o += a;
						continue;
					}
					if (o -= a, o > 0) continue;
					a = Math.min(a, a + o);
					let t = [...r[0]][0].length, s = e.slice(0, n + r.index + t + a), c = s.slice(n, -n);
					return {
						type: "del",
						raw: s,
						text: c,
						tokens: this.lexer.inlineTokens(c)
					};
				}
			}
		}
		autolink(e) {
			let t = this.rules.inline.autolink.exec(e);
			if (t) {
				let e, n;
				return t[2] === "@" ? (e = t[1], n = "mailto:" + e) : (e = t[1], n = e), {
					type: "link",
					raw: t[0],
					text: e,
					href: n,
					tokens: [{
						type: "text",
						raw: e,
						text: e
					}]
				};
			}
		}
		url(e) {
			let t;
			if (t = this.rules.inline.url.exec(e)) {
				let e, n;
				if (t[2] === "@") e = t[0], n = "mailto:" + e;
				else {
					let r;
					do
						r = t[0], t[0] = this.rules.inline._backpedal.exec(t[0])?.[0] ?? "";
					while (r !== t[0]);
					e = t[0], n = t[1] === "www." ? "http://" + t[0] : t[0];
				}
				return {
					type: "link",
					raw: t[0],
					text: e,
					href: n,
					tokens: [{
						type: "text",
						raw: e,
						text: e
					}]
				};
			}
		}
		inlineText(e) {
			let t = this.rules.inline.text.exec(e);
			if (t) {
				let e = this.lexer.state.inRawBlock;
				return {
					type: "text",
					raw: t[0],
					text: t[0],
					escaped: e
				};
			}
		}
	}, q = class e {
		tokens;
		options;
		state;
		inlineQueue;
		tokenizer;
		constructor(e) {
			this.tokens = [], this.tokens.links = Object.create(null), this.options = e || t, this.options.tokenizer = this.options.tokenizer || new K(), this.tokenizer = this.options.tokenizer, this.tokenizer.options = this.options, this.tokenizer.lexer = this, this.inlineQueue = [], this.state = {
				inLink: false,
				inRawBlock: false,
				top: true
			};
			let n = {
				other: o,
				block: R.normal,
				inline: z.normal
			};
			this.options.pedantic ? (n.block = R.pedantic, n.inline = z.pedantic) : this.options.gfm && (n.block = R.gfm, n.inline = this.options.breaks ? z.breaks : z.gfm), this.tokenizer.rules = n;
		}
		static get rules() {
			return {
				block: R,
				inline: z
			};
		}
		static lex(t, n) {
			return new e(n).lex(t);
		}
		static lexInline(t, n) {
			return new e(n).inlineTokens(t);
		}
		lex(e) {
			e = e.replace(o.carriageReturn, "\n"), this.blockTokens(e, this.tokens);
			for (let e = 0; e < this.inlineQueue.length; e++) {
				let t = this.inlineQueue[e];
				this.inlineTokens(t.src, t.tokens);
			}
			return this.inlineQueue = [], this.tokens;
		}
		blockTokens(e, t = [], n = false) {
			for (this.tokenizer.lexer = this, this.options.pedantic && (e = e.replace(o.tabCharGlobal, "    ").replace(o.spaceLine, "")); e;) {
				let r;
				if (this.options.extensions?.block?.some((n) => (r = n.call({ lexer: this }, e, t)) ? (e = e.substring(r.raw.length), t.push(r), true) : false)) continue;
				if (r = this.tokenizer.space(e)) {
					e = e.substring(r.raw.length);
					let n = t.at(-1);
					r.raw.length === 1 && n !== void 0 ? n.raw += "\n" : t.push(r);
					continue;
				}
				if (r = this.tokenizer.code(e)) {
					e = e.substring(r.raw.length);
					let n = t.at(-1);
					n?.type === "paragraph" || n?.type === "text" ? (n.raw += (n.raw.endsWith("\n") ? "" : "\n") + r.raw, n.text += "\n" + r.text, this.inlineQueue.at(-1).src = n.text) : t.push(r);
					continue;
				}
				if (r = this.tokenizer.fences(e)) {
					e = e.substring(r.raw.length), t.push(r);
					continue;
				}
				if (r = this.tokenizer.heading(e)) {
					e = e.substring(r.raw.length), t.push(r);
					continue;
				}
				if (r = this.tokenizer.hr(e)) {
					e = e.substring(r.raw.length), t.push(r);
					continue;
				}
				if (r = this.tokenizer.blockquote(e)) {
					e = e.substring(r.raw.length), t.push(r);
					continue;
				}
				if (r = this.tokenizer.list(e)) {
					e = e.substring(r.raw.length), t.push(r);
					continue;
				}
				if (r = this.tokenizer.html(e)) {
					e = e.substring(r.raw.length), t.push(r);
					continue;
				}
				if (r = this.tokenizer.def(e)) {
					e = e.substring(r.raw.length);
					let n = t.at(-1);
					n?.type === "paragraph" || n?.type === "text" ? (n.raw += (n.raw.endsWith("\n") ? "" : "\n") + r.raw, n.text += "\n" + r.raw, this.inlineQueue.at(-1).src = n.text) : this.tokens.links[r.tag] || (this.tokens.links[r.tag] = {
						href: r.href,
						title: r.title
					}, t.push(r));
					continue;
				}
				if (r = this.tokenizer.table(e)) {
					e = e.substring(r.raw.length), t.push(r);
					continue;
				}
				if (r = this.tokenizer.lheading(e)) {
					e = e.substring(r.raw.length), t.push(r);
					continue;
				}
				let i = e;
				if (this.options.extensions?.startBlock) {
					let t = 1 / 0, n = e.slice(1), r;
					this.options.extensions.startBlock.forEach((e) => {
						r = e.call({ lexer: this }, n), typeof r == "number" && r >= 0 && (t = Math.min(t, r));
					}), t < 1 / 0 && t >= 0 && (i = e.substring(0, t + 1));
				}
				if (this.state.top && (r = this.tokenizer.paragraph(i))) {
					let a = t.at(-1);
					n && a?.type === "paragraph" ? (a.raw += (a.raw.endsWith("\n") ? "" : "\n") + r.raw, a.text += "\n" + r.text, this.inlineQueue.pop(), this.inlineQueue.at(-1).src = a.text) : t.push(r), n = i.length !== e.length, e = e.substring(r.raw.length);
					continue;
				}
				if (r = this.tokenizer.text(e)) {
					e = e.substring(r.raw.length);
					let n = t.at(-1);
					n?.type === "text" ? (n.raw += (n.raw.endsWith("\n") ? "" : "\n") + r.raw, n.text += "\n" + r.text, this.inlineQueue.pop(), this.inlineQueue.at(-1).src = n.text) : t.push(r);
					continue;
				}
				if (e) {
					let t = "Infinite loop on byte: " + e.charCodeAt(0);
					if (this.options.silent) {
						console.error(t);
						break;
					}
					throw Error(t);
				}
			}
			return this.state.top = true, t;
		}
		inline(e, t = []) {
			return this.inlineQueue.push({
				src: e,
				tokens: t
			}), t;
		}
		inlineTokens(e, t = []) {
			this.tokenizer.lexer = this;
			let n = e, r = null;
			if (this.tokens.links) {
				let e = Object.keys(this.tokens.links);
				if (e.length > 0) for (; (r = this.tokenizer.rules.inline.reflinkSearch.exec(n)) != null;) e.includes(r[0].slice(r[0].lastIndexOf("[") + 1, -1)) && (n = n.slice(0, r.index) + "[" + "a".repeat(r[0].length - 2) + "]" + n.slice(this.tokenizer.rules.inline.reflinkSearch.lastIndex));
			}
			for (; (r = this.tokenizer.rules.inline.anyPunctuation.exec(n)) != null;) n = n.slice(0, r.index) + "++" + n.slice(this.tokenizer.rules.inline.anyPunctuation.lastIndex);
			let i;
			for (; (r = this.tokenizer.rules.inline.blockSkip.exec(n)) != null;) i = r[2] ? r[2].length : 0, n = n.slice(0, r.index + i) + "[" + "a".repeat(r[0].length - i - 2) + "]" + n.slice(this.tokenizer.rules.inline.blockSkip.lastIndex);
			n = this.options.hooks?.emStrongMask?.call({ lexer: this }, n) ?? n;
			let a = false, o = "";
			for (; e;) {
				a || (o = ""), a = false;
				let r;
				if (this.options.extensions?.inline?.some((n) => (r = n.call({ lexer: this }, e, t)) ? (e = e.substring(r.raw.length), t.push(r), true) : false)) continue;
				if (r = this.tokenizer.escape(e)) {
					e = e.substring(r.raw.length), t.push(r);
					continue;
				}
				if (r = this.tokenizer.tag(e)) {
					e = e.substring(r.raw.length), t.push(r);
					continue;
				}
				if (r = this.tokenizer.link(e)) {
					e = e.substring(r.raw.length), t.push(r);
					continue;
				}
				if (r = this.tokenizer.reflink(e, this.tokens.links)) {
					e = e.substring(r.raw.length);
					let n = t.at(-1);
					r.type === "text" && n?.type === "text" ? (n.raw += r.raw, n.text += r.text) : t.push(r);
					continue;
				}
				if (r = this.tokenizer.emStrong(e, n, o)) {
					e = e.substring(r.raw.length), t.push(r);
					continue;
				}
				if (r = this.tokenizer.codespan(e)) {
					e = e.substring(r.raw.length), t.push(r);
					continue;
				}
				if (r = this.tokenizer.br(e)) {
					e = e.substring(r.raw.length), t.push(r);
					continue;
				}
				if (r = this.tokenizer.del(e, n, o)) {
					e = e.substring(r.raw.length), t.push(r);
					continue;
				}
				if (r = this.tokenizer.autolink(e)) {
					e = e.substring(r.raw.length), t.push(r);
					continue;
				}
				if (!this.state.inLink && (r = this.tokenizer.url(e))) {
					e = e.substring(r.raw.length), t.push(r);
					continue;
				}
				let i = e;
				if (this.options.extensions?.startInline) {
					let t = 1 / 0, n = e.slice(1), r;
					this.options.extensions.startInline.forEach((e) => {
						r = e.call({ lexer: this }, n), typeof r == "number" && r >= 0 && (t = Math.min(t, r));
					}), t < 1 / 0 && t >= 0 && (i = e.substring(0, t + 1));
				}
				if (r = this.tokenizer.inlineText(i)) {
					e = e.substring(r.raw.length), r.raw.slice(-1) !== "_" && (o = r.raw.slice(-1)), a = true;
					let n = t.at(-1);
					n?.type === "text" ? (n.raw += r.raw, n.text += r.text) : t.push(r);
					continue;
				}
				if (e) {
					let t = "Infinite loop on byte: " + e.charCodeAt(0);
					if (this.options.silent) {
						console.error(t);
						break;
					}
					throw Error(t);
				}
			}
			return t;
		}
	}, J = class {
		options;
		parser;
		constructor(e) {
			this.options = e || t;
		}
		space(e) {
			return "";
		}
		code({ text: e, lang: t, escaped: n }) {
			let r = (t || "").match(o.notSpaceStart)?.[0], i = e.replace(o.endingNewline, "") + "\n";
			return r ? "<pre><code class=\"language-" + V(r) + "\">" + (n ? i : V(i, true)) + "</code></pre>\n" : "<pre><code>" + (n ? i : V(i, true)) + "</code></pre>\n";
		}
		blockquote({ tokens: e }) {
			return `<blockquote>
${this.parser.parse(e)}</blockquote>
`;
		}
		html({ text: e }) {
			return e;
		}
		def(e) {
			return "";
		}
		heading({ tokens: e, depth: t }) {
			return `<h${t}>${this.parser.parseInline(e)}</h${t}>
`;
		}
		hr(e) {
			return "<hr>\n";
		}
		list(e) {
			let t = e.ordered, n = e.start, r = "";
			for (let t = 0; t < e.items.length; t++) {
				let n = e.items[t];
				r += this.listitem(n);
			}
			let i = t ? "ol" : "ul", a = t && n !== 1 ? " start=\"" + n + "\"" : "";
			return "<" + i + a + ">\n" + r + "</" + i + ">\n";
		}
		listitem(e) {
			return `<li>${this.parser.parse(e.tokens)}</li>
`;
		}
		checkbox({ checked: e }) {
			return "<input " + (e ? "checked=\"\" " : "") + "disabled=\"\" type=\"checkbox\"> ";
		}
		paragraph({ tokens: e }) {
			return `<p>${this.parser.parseInline(e)}</p>
`;
		}
		table(e) {
			let t = "", n = "";
			for (let t = 0; t < e.header.length; t++) n += this.tablecell(e.header[t]);
			t += this.tablerow({ text: n });
			let r = "";
			for (let t = 0; t < e.rows.length; t++) {
				let i = e.rows[t];
				n = "";
				for (let e = 0; e < i.length; e++) n += this.tablecell(i[e]);
				r += this.tablerow({ text: n });
			}
			return r &&= `<tbody>${r}</tbody>`, "<table>\n<thead>\n" + t + "</thead>\n" + r + "</table>\n";
		}
		tablerow({ text: e }) {
			return `<tr>
${e}</tr>
`;
		}
		tablecell(e) {
			let t = this.parser.parseInline(e.tokens), n = e.header ? "th" : "td";
			return (e.align ? `<${n} align="${e.align}">` : `<${n}>`) + t + `</${n}>
`;
		}
		strong({ tokens: e }) {
			return `<strong>${this.parser.parseInline(e)}</strong>`;
		}
		em({ tokens: e }) {
			return `<em>${this.parser.parseInline(e)}</em>`;
		}
		codespan({ text: e }) {
			return `<code>${V(e, true)}</code>`;
		}
		br(e) {
			return "<br>";
		}
		del({ tokens: e }) {
			return `<del>${this.parser.parseInline(e)}</del>`;
		}
		link({ href: e, title: t, tokens: n }) {
			let r = this.parser.parseInline(n), i = H(e);
			if (i === null) return r;
			e = i;
			let a = "<a href=\"" + e + "\"";
			return t && (a += " title=\"" + V(t) + "\""), a += ">" + r + "</a>", a;
		}
		image({ href: e, title: t, text: n, tokens: r }) {
			r && (n = this.parser.parseInline(r, this.parser.textRenderer));
			let i = H(e);
			if (i === null) return V(n);
			e = i;
			let a = `<img src="${e}" alt="${V(n)}"`;
			return t && (a += ` title="${V(t)}"`), a += ">", a;
		}
		text(e) {
			return "tokens" in e && e.tokens ? this.parser.parseInline(e.tokens) : "escaped" in e && e.escaped ? e.text : V(e.text);
		}
	}, Y = class {
		strong({ text: e }) {
			return e;
		}
		em({ text: e }) {
			return e;
		}
		codespan({ text: e }) {
			return e;
		}
		del({ text: e }) {
			return e;
		}
		html({ text: e }) {
			return e;
		}
		text({ text: e }) {
			return e;
		}
		link({ text: e }) {
			return "" + e;
		}
		image({ text: e }) {
			return "" + e;
		}
		br() {
			return "";
		}
		checkbox({ raw: e }) {
			return e;
		}
	}, X = class e {
		options;
		renderer;
		textRenderer;
		constructor(e) {
			this.options = e || t, this.options.renderer = this.options.renderer || new J(), this.renderer = this.options.renderer, this.renderer.options = this.options, this.renderer.parser = this, this.textRenderer = new Y();
		}
		static parse(t, n) {
			return new e(n).parse(t);
		}
		static parseInline(t, n) {
			return new e(n).parseInline(t);
		}
		parse(e) {
			this.renderer.parser = this;
			let t = "";
			for (let n = 0; n < e.length; n++) {
				let r = e[n];
				if (this.options.extensions?.renderers?.[r.type]) {
					let e = r, n = this.options.extensions.renderers[e.type].call({ parser: this }, e);
					if (n !== false || ![
						"space",
						"hr",
						"heading",
						"code",
						"table",
						"blockquote",
						"list",
						"html",
						"def",
						"paragraph",
						"text"
					].includes(e.type)) {
						t += n || "";
						continue;
					}
				}
				let i = r;
				switch (i.type) {
					case "space":
						t += this.renderer.space(i);
						break;
					case "hr":
						t += this.renderer.hr(i);
						break;
					case "heading":
						t += this.renderer.heading(i);
						break;
					case "code":
						t += this.renderer.code(i);
						break;
					case "table":
						t += this.renderer.table(i);
						break;
					case "blockquote":
						t += this.renderer.blockquote(i);
						break;
					case "list":
						t += this.renderer.list(i);
						break;
					case "checkbox":
						t += this.renderer.checkbox(i);
						break;
					case "html":
						t += this.renderer.html(i);
						break;
					case "def":
						t += this.renderer.def(i);
						break;
					case "paragraph":
						t += this.renderer.paragraph(i);
						break;
					case "text":
						t += this.renderer.text(i);
						break;
					default: {
						let e = "Token with \"" + i.type + "\" type was not found.";
						if (this.options.silent) return console.error(e), "";
						throw Error(e);
					}
				}
			}
			return t;
		}
		parseInline(e, t = this.renderer) {
			this.renderer.parser = this;
			let n = "";
			for (let r = 0; r < e.length; r++) {
				let i = e[r];
				if (this.options.extensions?.renderers?.[i.type]) {
					let e = this.options.extensions.renderers[i.type].call({ parser: this }, i);
					if (e !== false || ![
						"escape",
						"html",
						"link",
						"image",
						"strong",
						"em",
						"codespan",
						"br",
						"del",
						"text"
					].includes(i.type)) {
						n += e || "";
						continue;
					}
				}
				let a = i;
				switch (a.type) {
					case "escape":
						n += t.text(a);
						break;
					case "html":
						n += t.html(a);
						break;
					case "link":
						n += t.link(a);
						break;
					case "image":
						n += t.image(a);
						break;
					case "checkbox":
						n += t.checkbox(a);
						break;
					case "strong":
						n += t.strong(a);
						break;
					case "em":
						n += t.em(a);
						break;
					case "codespan":
						n += t.codespan(a);
						break;
					case "br":
						n += t.br(a);
						break;
					case "del":
						n += t.del(a);
						break;
					case "text":
						n += t.text(a);
						break;
					default: {
						let e = "Token with \"" + a.type + "\" type was not found.";
						if (this.options.silent) return console.error(e), "";
						throw Error(e);
					}
				}
			}
			return n;
		}
	}, Z = class {
		options;
		block;
		constructor(e) {
			this.options = e || t;
		}
		static passThroughHooks = /* @__PURE__ */ new Set([
			"preprocess",
			"postprocess",
			"processAllTokens",
			"emStrongMask"
		]);
		static passThroughHooksRespectAsync = /* @__PURE__ */ new Set([
			"preprocess",
			"postprocess",
			"processAllTokens"
		]);
		preprocess(e) {
			return e;
		}
		postprocess(e) {
			return e;
		}
		processAllTokens(e) {
			return e;
		}
		emStrongMask(e) {
			return e;
		}
		provideLexer() {
			return this.block ? q.lex : q.lexInline;
		}
		provideParser() {
			return this.block ? X.parse : X.parseInline;
		}
	}, Q = new class {
		defaults = e();
		options = this.setOptions;
		parse = this.parseMarkdown(true);
		parseInline = this.parseMarkdown(false);
		Parser = X;
		Renderer = J;
		TextRenderer = Y;
		Lexer = q;
		Tokenizer = K;
		Hooks = Z;
		constructor(...e) {
			this.use(...e);
		}
		walkTokens(e, t) {
			let n = [];
			for (let r of e) switch (n = n.concat(t.call(this, r)), r.type) {
				case "table": {
					let e = r;
					for (let r of e.header) n = n.concat(this.walkTokens(r.tokens, t));
					for (let r of e.rows) for (let e of r) n = n.concat(this.walkTokens(e.tokens, t));
					break;
				}
				case "list": {
					let e = r;
					n = n.concat(this.walkTokens(e.items, t));
					break;
				}
				default: {
					let e = r;
					this.defaults.extensions?.childTokens?.[e.type] ? this.defaults.extensions.childTokens[e.type].forEach((r) => {
						let i = e[r].flat(1 / 0);
						n = n.concat(this.walkTokens(i, t));
					}) : e.tokens && (n = n.concat(this.walkTokens(e.tokens, t)));
				}
			}
			return n;
		}
		use(...e) {
			let t = this.defaults.extensions || {
				renderers: {},
				childTokens: {}
			};
			return e.forEach((e) => {
				let n = { ...e };
				if (n.async = this.defaults.async || n.async || false, e.extensions && (e.extensions.forEach((e) => {
					if (!e.name) throw Error("extension name required");
					if ("renderer" in e) {
						let n = t.renderers[e.name];
						n ? t.renderers[e.name] = function(...t) {
							let r = e.renderer.apply(this, t);
							return r === false && (r = n.apply(this, t)), r;
						} : t.renderers[e.name] = e.renderer;
					}
					if ("tokenizer" in e) {
						if (!e.level || e.level !== "block" && e.level !== "inline") throw Error("extension level must be 'block' or 'inline'");
						let n = t[e.level];
						n ? n.unshift(e.tokenizer) : t[e.level] = [e.tokenizer], e.start && (e.level === "block" ? t.startBlock ? t.startBlock.push(e.start) : t.startBlock = [e.start] : e.level === "inline" && (t.startInline ? t.startInline.push(e.start) : t.startInline = [e.start]));
					}
					"childTokens" in e && e.childTokens && (t.childTokens[e.name] = e.childTokens);
				}), n.extensions = t), e.renderer) {
					let t = this.defaults.renderer || new J(this.defaults);
					for (let n in e.renderer) {
						if (!(n in t)) throw Error(`renderer '${n}' does not exist`);
						if (["options", "parser"].includes(n)) continue;
						let r = n, i = e.renderer[r], a = t[r];
						t[r] = (...e) => {
							let n = i.apply(t, e);
							return n === false && (n = a.apply(t, e)), n || "";
						};
					}
					n.renderer = t;
				}
				if (e.tokenizer) {
					let t = this.defaults.tokenizer || new K(this.defaults);
					for (let n in e.tokenizer) {
						if (!(n in t)) throw Error(`tokenizer '${n}' does not exist`);
						if ([
							"options",
							"rules",
							"lexer"
						].includes(n)) continue;
						let r = n, i = e.tokenizer[r], a = t[r];
						t[r] = (...e) => {
							let n = i.apply(t, e);
							return n === false && (n = a.apply(t, e)), n;
						};
					}
					n.tokenizer = t;
				}
				if (e.hooks) {
					let t = this.defaults.hooks || new Z();
					for (let n in e.hooks) {
						if (!(n in t)) throw Error(`hook '${n}' does not exist`);
						if (["options", "block"].includes(n)) continue;
						let r = n, i = e.hooks[r], a = t[r];
						t[r] = Z.passThroughHooks.has(n) ? (e) => {
							if (this.defaults.async && Z.passThroughHooksRespectAsync.has(n)) return (async () => {
								let n = await i.call(t, e);
								return a.call(t, n);
							})();
							let r = i.call(t, e);
							return a.call(t, r);
						} : (...e) => {
							if (this.defaults.async) return (async () => {
								let n = await i.apply(t, e);
								return n === false && (n = await a.apply(t, e)), n;
							})();
							let n = i.apply(t, e);
							return n === false && (n = a.apply(t, e)), n;
						};
					}
					n.hooks = t;
				}
				if (e.walkTokens) {
					let t = this.defaults.walkTokens, r = e.walkTokens;
					n.walkTokens = function(e) {
						let n = [];
						return n.push(r.call(this, e)), t && (n = n.concat(t.call(this, e))), n;
					};
				}
				this.defaults = {
					...this.defaults,
					...n
				};
			}), this;
		}
		setOptions(e) {
			return this.defaults = {
				...this.defaults,
				...e
			}, this;
		}
		lexer(e, t) {
			return q.lex(e, t ?? this.defaults);
		}
		parser(e, t) {
			return X.parse(e, t ?? this.defaults);
		}
		parseMarkdown(e) {
			return (t, n) => {
				let r = { ...n }, i = {
					...this.defaults,
					...r
				}, a = this.onError(!!i.silent, !!i.async);
				if (this.defaults.async === true && r.async === false) return a(/* @__PURE__ */ Error("marked(): The async option was set to true by an extension. Remove async: false from the parse options object to return a Promise."));
				if (typeof t > "u" || t === null) return a(/* @__PURE__ */ Error("marked(): input parameter is undefined or null"));
				if (typeof t != "string") return a(/* @__PURE__ */ Error("marked(): input parameter is of type " + Object.prototype.toString.call(t) + ", string expected"));
				if (i.hooks && (i.hooks.options = i, i.hooks.block = e), i.async) return (async () => {
					let n = i.hooks ? await i.hooks.preprocess(t) : t, r = await (i.hooks ? await i.hooks.provideLexer() : e ? q.lex : q.lexInline)(n, i), a = i.hooks ? await i.hooks.processAllTokens(r) : r;
					i.walkTokens && await Promise.all(this.walkTokens(a, i.walkTokens));
					let o = await (i.hooks ? await i.hooks.provideParser() : e ? X.parse : X.parseInline)(a, i);
					return i.hooks ? await i.hooks.postprocess(o) : o;
				})().catch(a);
				try {
					i.hooks && (t = i.hooks.preprocess(t));
					let n = (i.hooks ? i.hooks.provideLexer() : e ? q.lex : q.lexInline)(t, i);
					i.hooks && (n = i.hooks.processAllTokens(n)), i.walkTokens && this.walkTokens(n, i.walkTokens);
					let r = (i.hooks ? i.hooks.provideParser() : e ? X.parse : X.parseInline)(n, i);
					return i.hooks && (r = i.hooks.postprocess(r)), r;
				} catch (e) {
					return a(e);
				}
			};
		}
		onError(e, t) {
			return (n) => {
				if (n.message += "\nPlease report this to https://github.com/markedjs/marked.", e) {
					let e = "<p>An error occurred:</p><pre>" + V(n.message + "", true) + "</pre>";
					return t ? Promise.resolve(e) : e;
				}
				if (t) return Promise.reject(n);
				throw n;
			};
		}
	}();
	function $(e, t) {
		return Q.parse(e, t);
	}
	$.options = $.setOptions = function(e) {
		return Q.setOptions(e), $.defaults = Q.defaults, n($.defaults), $;
	}, $.getDefaults = e, $.defaults = t, $.use = function(...e) {
		return Q.use(...e), $.defaults = Q.defaults, n($.defaults), $;
	}, $.walkTokens = function(e, t) {
		return Q.walkTokens(e, t);
	}, $.parseInline = Q.parseInline, $.Parser = X, $.parser = X.parse, $.Renderer = J, $.TextRenderer = Y, $.Lexer = q, $.lexer = q.lex, $.Tokenizer = K, $.Hooks = Z, $.parse = $, $.options, $.setOptions, $.use, $.walkTokens, $.parseInline, X.parse, q.lex;
	//#endregion
	//#region plugin/notes/index.ts
	var Ae = () => {
		let e, t = null, n;
		function r() {
			if (t && !t.closed) t.focus();
			else {
				if (t = window.open("about:blank", "reveal.js - Notes", "width=1100,height=700"), t.marked = $, t.document.write("<!--\n	NOTE: You need to build the notes plugin after making changes to this file.\n-->\n<html lang=\"en\">\n	<head>\n		<meta charset=\"utf-8\">\n\n		<title>reveal.js - Speaker View</title>\n\n		<style>\n			body {\n				font-family: Helvetica;\n				font-size: 18px;\n			}\n\n			#current-slide,\n			#upcoming-slide,\n			#speaker-controls {\n				padding: 6px;\n				box-sizing: border-box;\n				-moz-box-sizing: border-box;\n			}\n\n			#current-slide iframe,\n			#upcoming-slide iframe {\n				width: 100%;\n				height: 100%;\n				border: 1px solid #ddd;\n			}\n\n			#current-slide .label,\n			#upcoming-slide .label {\n				position: absolute;\n				top: 10px;\n				left: 10px;\n				z-index: 2;\n			}\n\n			#connection-status {\n				position: absolute;\n				top: 0;\n				left: 0;\n				width: 100%;\n				height: 100%;\n				z-index: 20;\n				padding: 30% 20% 20% 20%;\n				font-size: 18px;\n				color: #222;\n				background: #fff;\n				text-align: center;\n				box-sizing: border-box;\n				line-height: 1.4;\n			}\n\n			.overlay-element {\n				height: 34px;\n				line-height: 34px;\n				padding: 0 10px;\n				text-shadow: none;\n				background: rgba( 220, 220, 220, 0.8 );\n				color: #222;\n				font-size: 14px;\n			}\n\n			.overlay-element.interactive:hover {\n				background: rgba( 220, 220, 220, 1 );\n			}\n\n			#current-slide {\n				position: absolute;\n				width: 60%;\n				height: 100%;\n				top: 0;\n				left: 0;\n				padding-right: 0;\n			}\n\n			#upcoming-slide {\n				position: absolute;\n				width: 40%;\n				height: 40%;\n				right: 0;\n				top: 0;\n			}\n\n			/* Speaker controls */\n			#speaker-controls {\n				position: absolute;\n				top: 40%;\n				right: 0;\n				width: 40%;\n				height: 60%;\n				overflow: auto;\n				font-size: 18px;\n			}\n\n				.speaker-controls-time.hidden,\n				.speaker-controls-notes.hidden {\n					display: none;\n				}\n\n				.speaker-controls-time .label,\n				.speaker-controls-pace .label,\n				.speaker-controls-notes .label {\n					text-transform: uppercase;\n					font-weight: normal;\n					font-size: 0.66em;\n					color: #666;\n					margin: 0;\n				}\n\n				.speaker-controls-time, .speaker-controls-pace {\n					border-bottom: 1px solid rgba( 200, 200, 200, 0.5 );\n					margin-bottom: 10px;\n					padding: 10px 16px;\n					padding-bottom: 20px;\n					cursor: pointer;\n				}\n\n				.speaker-controls-time .reset-button {\n					opacity: 0;\n					float: right;\n					color: #666;\n					text-decoration: none;\n				}\n				.speaker-controls-time:hover .reset-button {\n					opacity: 1;\n				}\n\n				.speaker-controls-time .timer,\n				.speaker-controls-time .clock {\n					width: 50%;\n				}\n\n				.speaker-controls-time .timer,\n				.speaker-controls-time .clock,\n				.speaker-controls-time .pacing .hours-value,\n				.speaker-controls-time .pacing .minutes-value,\n				.speaker-controls-time .pacing .seconds-value {\n					font-size: 1.9em;\n				}\n\n				.speaker-controls-time .timer {\n					float: left;\n				}\n\n				.speaker-controls-time .clock {\n					float: right;\n					text-align: right;\n				}\n\n				.speaker-controls-time span.mute {\n					opacity: 0.3;\n				}\n\n				.speaker-controls-time .pacing-title {\n					margin-top: 5px;\n				}\n\n				.speaker-controls-time .pacing.ahead {\n					color: blue;\n				}\n\n				.speaker-controls-time .pacing.on-track {\n					color: green;\n				}\n\n				.speaker-controls-time .pacing.behind {\n					color: red;\n				}\n\n				.speaker-controls-notes {\n					padding: 10px 16px;\n				}\n\n				.speaker-controls-notes .value {\n					margin-top: 5px;\n					line-height: 1.4;\n					font-size: 1.2em;\n				}\n\n			/* Layout selector\xA0*/\n			#speaker-layout {\n				position: absolute;\n				top: 10px;\n				right: 10px;\n				color: #222;\n				z-index: 10;\n			}\n				#speaker-layout select {\n					position: absolute;\n					width: 100%;\n					height: 100%;\n					top: 0;\n					left: 0;\n					border: 0;\n					box-shadow: 0;\n					cursor: pointer;\n					opacity: 0;\n\n					font-size: 1em;\n					background-color: transparent;\n\n					-moz-appearance: none;\n					-webkit-appearance: none;\n					-webkit-tap-highlight-color: rgba(0, 0, 0, 0);\n				}\n\n				#speaker-layout select:focus {\n					outline: none;\n					box-shadow: none;\n				}\n\n			.clear {\n				clear: both;\n			}\n\n			/* Speaker layout: Wide */\n			body[data-speaker-layout=\"wide\"] #current-slide,\n			body[data-speaker-layout=\"wide\"] #upcoming-slide {\n				width: 50%;\n				height: 45%;\n				padding: 6px;\n			}\n\n			body[data-speaker-layout=\"wide\"] #current-slide {\n				top: 0;\n				left: 0;\n			}\n\n			body[data-speaker-layout=\"wide\"] #upcoming-slide {\n				top: 0;\n				left: 50%;\n			}\n\n			body[data-speaker-layout=\"wide\"] #speaker-controls {\n				top: 45%;\n				left: 0;\n				width: 100%;\n				height: 50%;\n				font-size: 1.25em;\n			}\n\n			/* Speaker layout: Tall */\n			body[data-speaker-layout=\"tall\"] #current-slide,\n			body[data-speaker-layout=\"tall\"] #upcoming-slide {\n				width: 45%;\n				height: 50%;\n				padding: 6px;\n			}\n\n			body[data-speaker-layout=\"tall\"] #current-slide {\n				top: 0;\n				left: 0;\n			}\n\n			body[data-speaker-layout=\"tall\"] #upcoming-slide {\n				top: 50%;\n				left: 0;\n			}\n\n			body[data-speaker-layout=\"tall\"] #speaker-controls {\n				padding-top: 40px;\n				top: 0;\n				left: 45%;\n				width: 55%;\n				height: 100%;\n				font-size: 1.25em;\n			}\n\n			/* Speaker layout: Notes only */\n			body[data-speaker-layout=\"notes-only\"] #current-slide,\n			body[data-speaker-layout=\"notes-only\"] #upcoming-slide {\n				display: none;\n			}\n\n			body[data-speaker-layout=\"notes-only\"] #speaker-controls {\n				padding-top: 40px;\n				top: 0;\n				left: 0;\n				width: 100%;\n				height: 100%;\n				font-size: 1.25em;\n			}\n\n			@media screen and (max-width: 1080px) {\n				body[data-speaker-layout=\"default\"] #speaker-controls {\n					font-size: 16px;\n				}\n			}\n\n			@media screen and (max-width: 900px) {\n				body[data-speaker-layout=\"default\"] #speaker-controls {\n					font-size: 14px;\n				}\n			}\n\n			@media screen and (max-width: 800px) {\n				body[data-speaker-layout=\"default\"] #speaker-controls {\n					font-size: 12px;\n				}\n			}\n\n		</style>\n	</head>\n\n	<body>\n\n		<div id=\"connection-status\">Loading speaker view...</div>\n\n		<div id=\"current-slide\"></div>\n		<div id=\"upcoming-slide\"><span class=\"overlay-element label\">Upcoming</span></div>\n		<div id=\"speaker-controls\">\n			<div class=\"speaker-controls-time\">\n				<h4 class=\"label\">Time <span class=\"reset-button\">Click to Reset</span></h4>\n				<div class=\"clock\">\n					<span class=\"clock-value\">0:00 AM</span>\n				</div>\n				<div class=\"timer\">\n					<span class=\"hours-value\">00</span><span class=\"minutes-value\">:00</span><span class=\"seconds-value\">:00</span>\n				</div>\n				<div class=\"clear\"></div>\n\n				<h4 class=\"label pacing-title\" style=\"display: none\">Pacing – Time to finish current slide</h4>\n				<div class=\"pacing\" style=\"display: none\">\n					<span class=\"hours-value\">00</span><span class=\"minutes-value\">:00</span><span class=\"seconds-value\">:00</span>\n				</div>\n			</div>\n\n			<div class=\"speaker-controls-notes hidden\">\n				<h4 class=\"label\">Notes</h4>\n				<div class=\"value\"></div>\n			</div>\n		</div>\n		<div id=\"speaker-layout\" class=\"overlay-element interactive\">\n			<span class=\"speaker-layout-label\"></span>\n			<select class=\"speaker-layout-dropdown\"></select>\n		</div>\n\n		<script>\n\n			(function() {\n\n				var notes,\n					notesValue,\n					currentState,\n					currentSlide,\n					upcomingSlide,\n					layoutLabel,\n					layoutDropdown,\n					pendingCalls = {},\n					lastRevealApiCallId = 0,\n					connected = false\n\n				var connectionStatus = document.querySelector( '#connection-status' );\n\n				var SPEAKER_LAYOUTS = {\n					'default': 'Default',\n					'wide': 'Wide',\n					'tall': 'Tall',\n					'notes-only': 'Notes only'\n				};\n\n				setupLayout();\n\n				let openerOrigin;\n\n				try {\n					openerOrigin = window.opener.location.origin;\n				}\n				catch ( error ) { console.warn( error ) }\n\n				// In order to prevent XSS, the speaker view will only run if its\n				// opener has the same origin as itself\n				if( window.location.origin !== openerOrigin ) {\n					connectionStatus.innerHTML = 'Cross origin error.<br>The speaker window can only be opened from the same origin.';\n					return;\n				}\n\n				var connectionTimeout = setTimeout( function() {\n					connectionStatus.innerHTML = 'Error connecting to main window.<br>Please try closing and reopening the speaker view.';\n				}, 5000 );\n\n				window.addEventListener( 'message', function( event ) {\n\n					// Validate the origin of all messages to avoid parsing messages\n					// that aren't meant for us. Ignore when running off file:// so\n					// that the speaker view continues to work without a web server.\n					if( window.location.origin !== event.origin && window.location.origin !== 'file://' ) {\n						return\n					}\n\n					clearTimeout( connectionTimeout );\n					connectionStatus.style.display = 'none';\n\n					var data = JSON.parse( event.data );\n\n					// The overview mode is only useful to the reveal.js instance\n					// where navigation occurs so we don't sync it\n					if( data.state ) delete data.state.overview;\n\n					// Messages sent by the notes plugin inside of the main window\n					if( data && data.namespace === 'reveal-notes' ) {\n						if( data.type === 'connect' ) {\n							handleConnectMessage( data );\n						}\n						else if( data.type === 'state' ) {\n							handleStateMessage( data );\n						}\n						else if( data.type === 'return' ) {\n							pendingCalls[data.callId](data.result);\n							delete pendingCalls[data.callId];\n						}\n					}\n					// Messages sent by the reveal.js inside of the current slide preview\n					else if( data && data.namespace === 'reveal' ) {\n						const supportedEvents = [\n							'slidechanged',\n							'fragmentshown',\n							'fragmenthidden',\n							'paused',\n							'resumed',\n							'previewiframe',\n							'previewimage',\n							'previewvideo',\n							'closeoverlay'\n						];\n\n						if( /ready/.test( data.eventName ) ) {\n							// Send a message back to notify that the handshake is complete\n							window.opener.postMessage( JSON.stringify({ namespace: 'reveal-notes', type: 'connected'} ), '*' );\n						}\n						else if( supportedEvents.includes( data.eventName ) && currentState !== JSON.stringify( data.state ) ) {\n							dispatchStateToMainWindow( data.state );\n						}\n					}\n\n				} );\n\n				/**\n				 * Updates the presentation in the main window to match the state\n				 * of the presentation in the notes window.\n				 */\n				const dispatchStateToMainWindow = debounce(( state ) => {\n					window.opener.postMessage( JSON.stringify({ method: 'setState', args: [ state ]} ), '*' );\n				}, 500);\n\n				/**\n				 * Asynchronously calls the Reveal.js API of the main frame.\n				 */\n				function callRevealApi( methodName, methodArguments, callback ) {\n\n					var callId = ++lastRevealApiCallId;\n					pendingCalls[callId] = callback;\n					window.opener.postMessage( JSON.stringify( {\n						namespace: 'reveal-notes',\n						type: 'call',\n						callId: callId,\n						methodName: methodName,\n						arguments: methodArguments\n					} ), '*' );\n\n				}\n\n				/**\n				 * Called when the main window is trying to establish a\n				 * connection.\n				 */\n				function handleConnectMessage( data ) {\n\n					if( connected === false ) {\n						connected = true;\n\n						setupIframes( data );\n						setupKeyboard();\n						setupNotes();\n						setupTimer();\n						setupHeartbeat();\n					}\n\n				}\n\n				/**\n				 * Called when the main window sends an updated state.\n				 */\n				function handleStateMessage( data ) {\n\n					// Store the most recently set state to avoid circular loops\n					// applying the same state\n					currentState = JSON.stringify( data.state );\n\n					// No need for updating the notes in case of fragment changes\n					if ( data.notes ) {\n						notes.classList.remove( 'hidden' );\n						notesValue.style.whiteSpace = data.whitespace;\n						if( data.markdown ) {\n							notesValue.innerHTML = marked.parse( data.notes );\n						}\n						else {\n							notesValue.innerHTML = data.notes;\n						}\n					}\n					else {\n						notes.classList.add( 'hidden' );\n					}\n\n					// Don't show lightboxes in the upcoming slide\n					const { previewVideo, previewImage, previewIframe, ...upcomingState } = data.state;\n\n					// Update the note slides\n					currentSlide.contentWindow.postMessage( JSON.stringify({ method: 'setState', args: [ data.state ] }), '*' );\n					upcomingSlide.contentWindow.postMessage( JSON.stringify({ method: 'setState', args: [ upcomingState ] }), '*' );\n					upcomingSlide.contentWindow.postMessage( JSON.stringify({ method: 'next' }), '*' );\n\n				}\n\n				// Limit to max one state update per X ms\n				handleStateMessage = debounce( handleStateMessage, 200 );\n\n				/**\n				 * Forward keyboard events to the current slide window.\n				 * This enables keyboard events to work even if focus\n				 * isn't set on the current slide iframe.\n				 *\n				 * Block F5 default handling, it reloads and disconnects\n				 * the speaker notes window.\n				 */\n				function setupKeyboard() {\n\n					document.addEventListener( 'keydown', function( event ) {\n						if( event.keyCode === 116 || ( event.metaKey && event.keyCode === 82 ) ) {\n							event.preventDefault();\n							return false;\n						}\n						currentSlide.contentWindow.postMessage( JSON.stringify({ method: 'triggerKey', args: [ event.keyCode ] }), '*' );\n					} );\n\n				}\n\n				/**\n				 * Creates the preview iframes.\n				 */\n				function setupIframes( data ) {\n\n					var params = [\n						'receiver',\n						'progress=false',\n						'history=false',\n						'transition=none',\n						'autoSlide=0',\n						'backgroundTransition=none'\n					].join( '&' );\n\n					var urlSeparator = /\\?/.test(data.url) ? '&' : '?';\n					var hash = '#/' + data.state.indexh + '/' + data.state.indexv;\n					var currentURL = data.url + urlSeparator + params + '&scrollActivationWidth=false&postMessageEvents=true' + hash;\n					var upcomingURL = data.url + urlSeparator + params + '&scrollActivationWidth=false&controls=false' + hash;\n\n					currentSlide = document.createElement( 'iframe' );\n					currentSlide.setAttribute( 'width', 1280 );\n					currentSlide.setAttribute( 'height', 1024 );\n					currentSlide.setAttribute( 'src', currentURL );\n					document.querySelector( '#current-slide' ).appendChild( currentSlide );\n\n					upcomingSlide = document.createElement( 'iframe' );\n					upcomingSlide.setAttribute( 'width', 640 );\n					upcomingSlide.setAttribute( 'height', 512 );\n					upcomingSlide.setAttribute( 'src', upcomingURL );\n					document.querySelector( '#upcoming-slide' ).appendChild( upcomingSlide );\n\n				}\n\n				/**\n				 * Setup the notes UI.\n				 */\n				function setupNotes() {\n\n					notes = document.querySelector( '.speaker-controls-notes' );\n					notesValue = document.querySelector( '.speaker-controls-notes .value' );\n\n				}\n\n				/**\n				 * We send out a heartbeat at all times to ensure we can\n				 * reconnect with the main presentation window after reloads.\n				 */\n				function setupHeartbeat() {\n\n					setInterval( () => {\n						window.opener.postMessage( JSON.stringify({ namespace: 'reveal-notes', type: 'heartbeat'} ), '*' );\n					}, 1000 );\n\n				}\n\n				function getTimings( callback ) {\n\n					callRevealApi( 'getSlidesAttributes', [], function ( slideAttributes ) {\n						callRevealApi( 'getConfig', [], function ( config ) {\n							var totalTime = config.totalTime;\n							var minTimePerSlide = config.minimumTimePerSlide || 0;\n							var defaultTiming = config.defaultTiming;\n							if ((defaultTiming == null) && (totalTime == null)) {\n								callback(null);\n								return;\n							}\n							// Setting totalTime overrides defaultTiming\n							if (totalTime) {\n								defaultTiming = 0;\n							}\n							var timings = [];\n							for ( var i in slideAttributes ) {\n								var slide = slideAttributes[ i ];\n								var timing = defaultTiming;\n								if( slide.hasOwnProperty( 'data-timing' )) {\n									var t = slide[ 'data-timing' ];\n									timing = parseInt(t);\n									if( isNaN(timing) ) {\n										console.warn(\"Could not parse timing '\" + t + \"' of slide \" + i + \"; using default of \" + defaultTiming);\n										timing = defaultTiming;\n									}\n								}\n								timings.push(timing);\n							}\n							if ( totalTime ) {\n								// After we've allocated time to individual slides, we summarize it and\n								// subtract it from the total time\n								var remainingTime = totalTime - timings.reduce( function(a, b) { return a + b; }, 0 );\n								// The remaining time is divided by the number of slides that have 0 seconds\n								// allocated at the moment, giving the average time-per-slide on the remaining slides\n								var remainingSlides = (timings.filter( function(x) { return x == 0 }) ).length\n								var timePerSlide = Math.round( remainingTime / remainingSlides, 0 )\n								// And now we replace every zero-value timing with that average\n								timings = timings.map( function(x) { return (x==0 ? timePerSlide : x) } );\n							}\n							var slidesUnderMinimum = timings.filter( function(x) { return (x < minTimePerSlide) } ).length\n							if ( slidesUnderMinimum ) {\n								message = \"The pacing time for \" + slidesUnderMinimum + \" slide(s) is under the configured minimum of \" + minTimePerSlide + \" seconds. Check the data-timing attribute on individual slides, or consider increasing the totalTime or minimumTimePerSlide configuration options (or removing some slides).\";\n								alert(message);\n							}\n							callback( timings );\n						} );\n					} );\n\n				}\n\n				/**\n				 * Return the number of seconds allocated for presenting\n				 * all slides up to and including this one.\n				 */\n				function getTimeAllocated( timings, callback ) {\n\n					callRevealApi( 'getSlidePastCount', [], function ( currentSlide ) {\n						var allocated = 0;\n						for (var i in timings.slice(0, currentSlide + 1)) {\n							allocated += timings[i];\n						}\n						callback( allocated );\n					} );\n\n				}\n\n				/**\n				 * Create the timer and clock and start updating them\n				 * at an interval.\n				 */\n				function setupTimer() {\n\n					var start = new Date(),\n					timeEl = document.querySelector( '.speaker-controls-time' ),\n					clockEl = timeEl.querySelector( '.clock-value' ),\n					hoursEl = timeEl.querySelector( '.hours-value' ),\n					minutesEl = timeEl.querySelector( '.minutes-value' ),\n					secondsEl = timeEl.querySelector( '.seconds-value' ),\n					pacingTitleEl = timeEl.querySelector( '.pacing-title' ),\n					pacingEl = timeEl.querySelector( '.pacing' ),\n					pacingHoursEl = pacingEl.querySelector( '.hours-value' ),\n					pacingMinutesEl = pacingEl.querySelector( '.minutes-value' ),\n					pacingSecondsEl = pacingEl.querySelector( '.seconds-value' );\n\n					var timings = null;\n					getTimings( function ( _timings ) {\n\n						timings = _timings;\n						if (_timings !== null) {\n							pacingTitleEl.style.removeProperty('display');\n							pacingEl.style.removeProperty('display');\n						}\n\n						// Update once directly\n						_updateTimer();\n\n						// Then update every second\n						setInterval( _updateTimer, 1000 );\n\n					} );\n\n\n					function _resetTimer() {\n\n						if (timings == null) {\n							start = new Date();\n							_updateTimer();\n						}\n						else {\n							// Reset timer to beginning of current slide\n							getTimeAllocated( timings, function ( slideEndTimingSeconds ) {\n								var slideEndTiming = slideEndTimingSeconds * 1000;\n								callRevealApi( 'getSlidePastCount', [], function ( currentSlide ) {\n									var currentSlideTiming = timings[currentSlide] * 1000;\n									var previousSlidesTiming = slideEndTiming - currentSlideTiming;\n									var now = new Date();\n									start = new Date(now.getTime() - previousSlidesTiming);\n									_updateTimer();\n								} );\n							} );\n						}\n\n					}\n\n					timeEl.addEventListener( 'click', function() {\n						_resetTimer();\n						return false;\n					} );\n\n					function _displayTime( hrEl, minEl, secEl, time) {\n\n						var sign = Math.sign(time) == -1 ? \"-\" : \"\";\n						time = Math.abs(Math.round(time / 1000));\n						var seconds = time % 60;\n						var minutes = Math.floor( time / 60 ) % 60 ;\n						var hours = Math.floor( time / ( 60 * 60 )) ;\n						hrEl.innerHTML = sign + zeroPadInteger( hours );\n						if (hours == 0) {\n							hrEl.classList.add( 'mute' );\n						}\n						else {\n							hrEl.classList.remove( 'mute' );\n						}\n						minEl.innerHTML = ':' + zeroPadInteger( minutes );\n						if (hours == 0 && minutes == 0) {\n							minEl.classList.add( 'mute' );\n						}\n						else {\n							minEl.classList.remove( 'mute' );\n						}\n						secEl.innerHTML = ':' + zeroPadInteger( seconds );\n					}\n\n					function _updateTimer() {\n\n						var diff, hours, minutes, seconds,\n						now = new Date();\n\n						diff = now.getTime() - start.getTime();\n\n						clockEl.innerHTML = now.toLocaleTimeString( 'en-US', { hour12: true, hour: '2-digit', minute:'2-digit' } );\n						_displayTime( hoursEl, minutesEl, secondsEl, diff );\n						if (timings !== null) {\n							_updatePacing(diff);\n						}\n\n					}\n\n					function _updatePacing(diff) {\n\n						getTimeAllocated( timings, function ( slideEndTimingSeconds ) {\n							var slideEndTiming = slideEndTimingSeconds * 1000;\n\n							callRevealApi( 'getSlidePastCount', [], function ( currentSlide ) {\n								var currentSlideTiming = timings[currentSlide] * 1000;\n								var timeLeftCurrentSlide = slideEndTiming - diff;\n								if (timeLeftCurrentSlide < 0) {\n									pacingEl.className = 'pacing behind';\n								}\n								else if (timeLeftCurrentSlide < currentSlideTiming) {\n									pacingEl.className = 'pacing on-track';\n								}\n								else {\n									pacingEl.className = 'pacing ahead';\n								}\n								_displayTime( pacingHoursEl, pacingMinutesEl, pacingSecondsEl, timeLeftCurrentSlide );\n							} );\n						} );\n					}\n\n				}\n\n				/**\n				 * Sets up the speaker view layout and layout selector.\n				 */\n				function setupLayout() {\n\n					layoutDropdown = document.querySelector( '.speaker-layout-dropdown' );\n					layoutLabel = document.querySelector( '.speaker-layout-label' );\n\n					// Render the list of available layouts\n					for( var id in SPEAKER_LAYOUTS ) {\n						var option = document.createElement( 'option' );\n						option.setAttribute( 'value', id );\n						option.textContent = SPEAKER_LAYOUTS[ id ];\n						layoutDropdown.appendChild( option );\n					}\n\n					// Monitor the dropdown for changes\n					layoutDropdown.addEventListener( 'change', function( event ) {\n\n						setLayout( layoutDropdown.value );\n\n					}, false );\n\n					// Restore any currently persisted layout\n					setLayout( getLayout() );\n\n				}\n\n				/**\n				 * Sets a new speaker view layout. The layout is persisted\n				 * in local storage.\n				 */\n				function setLayout( value ) {\n\n					var title = SPEAKER_LAYOUTS[ value ];\n\n					layoutLabel.innerHTML = 'Layout' + ( title ? ( ': ' + title ) : '' );\n					layoutDropdown.value = value;\n\n					document.body.setAttribute( 'data-speaker-layout', value );\n\n					// Persist locally\n					if( supportsLocalStorage() ) {\n						window.localStorage.setItem( 'reveal-speaker-layout', value );\n					}\n\n				}\n\n				/**\n				 * Returns the ID of the most recently set speaker layout\n				 * or our default layout if none has been set.\n				 */\n				function getLayout() {\n\n					if( supportsLocalStorage() ) {\n						var layout = window.localStorage.getItem( 'reveal-speaker-layout' );\n						if( layout ) {\n							return layout;\n						}\n					}\n\n					// Default to the first record in the layouts hash\n					for( var id in SPEAKER_LAYOUTS ) {\n						return id;\n					}\n\n				}\n\n				function supportsLocalStorage() {\n\n					try {\n						localStorage.setItem('test', 'test');\n						localStorage.removeItem('test');\n						return true;\n					}\n					catch( e ) {\n						return false;\n					}\n\n				}\n\n				function zeroPadInteger( num ) {\n\n					var str = '00' + parseInt( num );\n					return str.substring( str.length - 2 );\n\n				}\n\n				/**\n				 * Limits the frequency at which a function can be called.\n				 */\n				function debounce( fn, ms ) {\n\n					var lastTime = 0,\n						timeout;\n\n					return function() {\n\n						var args = arguments;\n						var context = this;\n\n						clearTimeout( timeout );\n\n						var timeSinceLastCall = Date.now() - lastTime;\n						if( timeSinceLastCall > ms ) {\n							fn.apply( context, args );\n							lastTime = Date.now();\n						}\n						else {\n							timeout = setTimeout( function() {\n								fn.apply( context, args );\n								lastTime = Date.now();\n							}, ms - timeSinceLastCall );\n						}\n\n					}\n\n				}\n\n			})();\n\n		<\/script>\n	</body>\n</html>"), !t) {
					alert("Speaker view popup failed to open. Please make sure popups are allowed and reopen the speaker view.");
					return;
				}
				a();
			}
		}
		function i(e) {
			t && !t.closed ? t.focus() : (t = e, window.addEventListener("message", l), u());
		}
		function a() {
			let r = n.getConfig().url, i = typeof r == "string" ? r : window.location.protocol + "//" + window.location.host + window.location.pathname + window.location.search;
			e = setInterval(function() {
				t.postMessage(JSON.stringify({
					namespace: "reveal-notes",
					type: "connect",
					state: n.getState(),
					url: i
				}), "*");
			}, 500), window.addEventListener("message", l);
		}
		function o(e, r, i) {
			let a = n[e].apply(n, r);
			t.postMessage(JSON.stringify({
				namespace: "reveal-notes",
				type: "return",
				result: a,
				callId: i
			}), "*");
		}
		function s(e) {
			let r = n.getCurrentSlide(), i = r.querySelectorAll("aside.notes"), a = r.querySelector(".current-fragment"), o = {
				namespace: "reveal-notes",
				type: "state",
				notes: "",
				markdown: false,
				whitespace: "normal",
				state: n.getState()
			};
			if (r.hasAttribute("data-notes") && (o.notes = r.getAttribute("data-notes"), o.whitespace = "pre-wrap"), a) {
				let e = a.querySelector("aside.notes");
				e ? (o.notes = e.innerHTML, o.markdown = typeof e.getAttribute("data-markdown") == "string", i = null) : a.hasAttribute("data-notes") && (o.notes = a.getAttribute("data-notes"), o.whitespace = "pre-wrap", i = null);
			}
			i && i.length && (i = Array.from(i).filter((e) => e.closest(".fragment") === null), o.notes = i.map((e) => e.innerHTML).join("\n"), o.markdown = i[0] && typeof i[0].getAttribute("data-markdown") == "string"), t.postMessage(JSON.stringify(o), "*");
		}
		function c(e) {
			try {
				return window.location.origin === e.source.location.origin;
			} catch {
				return false;
			}
		}
		function l(t) {
			if (c(t)) try {
				let n = JSON.parse(t.data);
				n && n.namespace === "reveal-notes" && n.type === "connected" ? (clearInterval(e), u()) : n && n.namespace === "reveal-notes" && n.type === "call" && o(n.methodName, n.arguments, n.callId);
			} catch {}
		}
		function u() {
			n.on("slidechanged", s), n.on("fragmentshown", s), n.on("fragmenthidden", s), n.on("overviewhidden", s), n.on("overviewshown", s), n.on("paused", s), n.on("resumed", s), n.on("previewiframe", s), n.on("previewimage", s), n.on("previewvideo", s), n.on("closeoverlay", s), s();
		}
		return {
			id: "notes",
			init: function(e) {
				n = e, /receiver/i.test(window.location.search) || (window.location.search.match(/(\?|\&)notes/gi) === null ? window.addEventListener("message", (e) => {
					if (!t && typeof e.data == "string") {
						let t;
						try {
							t = JSON.parse(e.data);
						} catch {}
						t && t.namespace === "reveal-notes" && t.type === "heartbeat" && i(e.source);
					}
				}) : r(), n.addKeyBinding({
					keyCode: 83,
					key: "S",
					description: "Speaker notes view"
				}, function() {
					r();
				}));
			},
			open: r
		};
	};

	/*****************************************************************
	 ** Author: Asvin Goel, goel@telematique.eu
	 **
	 ** A plugin for reveal.js adding a chalkboard.
	 **
	 ** Version: 2.3.3
	 **
	 ** License: MIT license (see LICENSE.md)
	 **
	 ** Credits:
	 ** Chalkboard effect by Mohamed Moustafa https://github.com/mmoustafa/Chalkboard
	 ** Multi color support initially added by Kurt Rinnert https://github.com/rinnert
	 ** Compatibility with reveal.js v4 by Hakim El Hattab https://github.com/hakimel
	 ******************************************************************/


	window.RevealChalkboard = window.RevealChalkboard || {
		id: 'RevealChalkboard',
		init: function ( deck ) {
			initChalkboard.call(this, deck );
		},
		configure: function ( config ) {
			configure( config );
		},
		toggleNotesCanvas: function () {
			toggleNotesCanvas();
		},
		toggleChalkboard: function () {
			toggleChalkboard();
		},
		colorIndex: function () {
			colorIndex();
		},
		colorNext: function () {
			colorNext();
		},
		colorPrev: function () {
			colorPrev();
		},
		clear: function () {
			clear();
		},
		reset: function () {
			reset();
		},
		resetAll: function () {
			resetAll();
		},
		updateStorage: function () {
			updateStorage();
		},
		getData: function () {
			return getData();
		},
		download: function () {
			download();
		},
	};

	function scriptPath() {
		// obtain plugin path from the script element
		var src;
		if ( document.currentScript ) {
			src = document.currentScript.src;
		} else {
			var bundleSel = document.querySelector( 'script[src$="/dist/syncdeck-reveal.js"], script[src$="dist/syncdeck-reveal.js"]' );
			if ( bundleSel ) {
				src = bundleSel.src;
			} else {
				var sel = document.querySelector( 'script[src$="/chalkboard/chalkboard.js"], script[src$="chalkboard/chalkboard.js"], script[src$="/chalkboard/plugin.js"]' );
				if ( sel ) {
					src = sel.src;
				}
			}
		}
		if ( src && /\/dist\/syncdeck-reveal\.js(?:[?#].*)?$/.test( src ) ) {
			return src.replace( /\/dist\/syncdeck-reveal\.js(?:[?#].*)?$/, '/chalkboard/' );
		}
		var path = ( src === undefined ) ? "" : src.slice( 0, src.lastIndexOf( "/" ) + 1 );
	//console.log("Path: " + path);
		return path;
	}
	var path = scriptPath();

	const initChalkboard = function ( Reveal ) {
	//console.warn(path);
		/* Feature detection for passive event handling*/
		var passiveSupported = false;

		try {
			window.addEventListener( 'test', null, Object.defineProperty( {}, 'passive', {
				get: function () {
					passiveSupported = true;
				}
			} ) );
		} catch ( err ) {}


	/*****************************************************************
	 ** Configuration
	 ******************************************************************/
		var background, pens, draw, color;
		var grid = false;
		var boardmarkerWidth = 3;
		var chalkWidth = 7;
		var chalkEffect = 1.0;
		var rememberColor = [ true, false ];
		var eraser = {
			src: path + 'img/sponge.png',
			radius: 20
		};
		var boardmarkers = [ {
				color: 'rgba(100,100,100,1)',
				cursor: 'url(' + path + 'img/boardmarker-black.png), auto'
			},
			{
				color: 'rgba(30,144,255, 1)',
				cursor: 'url(' + path + 'img/boardmarker-blue.png), auto'
			},
			{
				color: 'rgba(220,20,60,1)',
				cursor: 'url(' + path + 'img/boardmarker-red.png), auto'
			},
			{
				color: 'rgba(50,205,50,1)',
				cursor: 'url(' + path + 'img/boardmarker-green.png), auto'
			},
			{
				color: 'rgba(255,140,0,1)',
				cursor: 'url(' + path + 'img/boardmarker-orange.png), auto'
			},
			{
				color: 'rgba(150,0,20150,1)',
				cursor: 'url(' + path + 'img/boardmarker-purple.png), auto'
			},
			{
				color: 'rgba(255,220,0,1)',
				cursor: 'url(' + path + 'img/boardmarker-yellow.png), auto'
			}
		];
		var chalks = [ {
				color: 'rgba(255,255,255,0.5)',
				cursor: 'url(' + path + 'img/chalk-white.png), auto'
			},
			{
				color: 'rgba(96, 154, 244, 0.5)',
				cursor: 'url(' + path + 'img/chalk-blue.png), auto'
			},
			{
				color: 'rgba(237, 20, 28, 0.5)',
				cursor: 'url(' + path + 'img/chalk-red.png), auto'
			},
			{
				color: 'rgba(20, 237, 28, 0.5)',
				cursor: 'url(' + path + 'img/chalk-green.png), auto'
			},
			{
				color: 'rgba(220, 133, 41, 0.5)',
				cursor: 'url(' + path + 'img/chalk-orange.png), auto'
			},
			{
				color: 'rgba(220,0,220,0.5)',
				cursor: 'url(' + path + 'img/chalk-purple.png), auto'
			},
			{
				color: 'rgba(255,220,0,0.5)',
				cursor: 'url(' + path + 'img/chalk-yellow.png), auto'
			}
		];

	  var sponge = 		{
			cursor: 'url(' + path + 'img/sponge.png), auto'
		};


		var keyBindings = {
			toggleNotesCanvas: {
				keyCode: 67,
				key: 'C',
				description: 'Toggle notes canvas'
			},
			toggleChalkboard: {
				keyCode: 66,
				key: 'B',
				description: 'Toggle chalkboard'
			},
			clear: {
				keyCode: 46,
				key: 'DEL',
				description: 'Clear drawings on slide'
			},
	/*
			reset: {
				keyCode: 173,
				key: '-',
				description: 'Reset drawings on slide'
			},
	*/
			resetAll: {
				keyCode: 8,
				key: 'BACKSPACE',
				description: 'Reset all drawings'
			},
			colorNext: {
				keyCode: 88,
				key: 'X',
				description: 'Next color'
			},
			colorPrev: {
				keyCode: 89,
				key: 'Y',
				description: 'Previous color'
			},
			download: {
				keyCode: 68,
				key: 'D',
				description: 'Download drawings'
			}
		};


		var theme = 'chalkboard';
		var color = [ 0, 0 ];
		var colorButtons = true;
		var boardHandle = true;
		var transition = 800;

		var readOnly = false;
		var messageType = 'broadcast';

		var config = configure( Reveal.getConfig().chalkboard || {} );
		if ( config.keyBindings ) {
			for ( var key in config.keyBindings ) {
				keyBindings[ key ] = config.keyBindings[ key ];
			}	}

		function configure( config ) {

			if ( config.boardmarkerWidth || config.penWidth ) boardmarkerWidth = config.boardmarkerWidth || config.penWidth;
			if ( config.chalkWidth ) chalkWidth = config.chalkWidth;
			if ( config.chalkEffect ) chalkEffect = config.chalkEffect;
			if ( config.rememberColor ) rememberColor = config.rememberColor;
			if ( config.eraser ) eraser = config.eraser;
			if ( config.boardmarkers ) boardmarkers = config.boardmarkers;
			if ( config.chalks ) chalks = config.chalks;

			if ( config.theme ) theme = config.theme;
			switch ( theme ) {
			case 'whiteboard':
				background = [ 'rgba(127,127,127,.1)', path + 'img/whiteboard.png' ];
				draw = [ drawWithBoardmarker, drawWithBoardmarker ];
				pens = [ boardmarkers, boardmarkers ];
				grid = {
					color: 'rgb(127,127,255,0.1)',
					distance: 40,
					width: 2
				};
				break;
			case 'chalkboard':
			default:
				background = [ 'rgba(127,127,127,.1)', path + 'img/blackboard.png' ];
				draw = [ drawWithBoardmarker, drawWithChalk ];
				pens = [ boardmarkers, chalks ];
				grid = {
					color: 'rgb(50,50,10,0.5)',
					distance: 80,
					width: 2
				};
			}

			if ( config.background ) background = config.background;
			if ( config.grid != undefined ) grid = config.grid;

			if ( config.toggleChalkboardButton != undefined ) config.toggleChalkboardButton;
			if ( config.toggleNotesButton != undefined ) config.toggleNotesButton;
			if ( config.colorButtons != undefined ) colorButtons = config.colorButtons;
			if ( config.boardHandle != undefined ) boardHandle = config.boardHandle;
			if ( config.transition ) transition = config.transition;

			if ( config.readOnly != undefined ) readOnly = config.readOnly;
			if ( config.messageType ) messageType = config.messageType;

			if ( drawingCanvas && ( config.theme || config.background || config.grid ) ) {
				var canvas = document.getElementById( drawingCanvas[ 1 ].id );
				canvas.style.background = 'url("' + background[ 1 ] + '") repeat';
				clearCanvas( 1 );
				drawGrid();
			}

			return config;
		}
	/*****************************************************************
	 ** Setup
	 ******************************************************************/

		function whenReady( callback ) {
			// wait for markdown to be parsed and code to be highlighted
			if ( !document.querySelector( 'section[data-markdown]:not([data-markdown-parsed])' ) 
				   && !document.querySelector( '[data-load]:not([data-loaded])') 
			     && !document.querySelector( 'code[data-line-numbers*="|"]') 	
			) {
				callback();
			} else {
				console.log( "Wait for external sources to be loaded and code to be highlighted" );
				setTimeout( whenReady, 500, callback );
			}
		}

		function whenLoaded( callback ) {
			// wait for drawings to be loaded and markdown to be parsed
			if ( loaded !== null ) {
				callback();
			} else {
				console.log( "Wait for drawings to be loaded" );
				setTimeout( whenLoaded, 500, callback );
			}
		}

		var drawingCanvas = [ {
			id: 'notescanvas'
		}, {
			id: 'chalkboard'
		} ];
		setupDrawingCanvas( 0 );
		setupDrawingCanvas( 1 );

		var mode = 0; // 0: notes canvas, 1: chalkboard
		var board = 0; // board index (only for chalkboard)

		var mouseX = 0;
		var mouseY = 0;
		var lastX = null;
		var lastY = null;

		var drawing = false;
		var erasing = false;

		var slideStart = Date.now();
		var slideIndices = {
			h: 0,
			v: 0
		};

		var timeouts = [
			[],
			[]
		];
		var slidechangeTimeout = null;
		var pendingTransitionEnd = null; // { el, fn } — cleaned up by clearCanvas(0)
		var updateStorageTimeout = null;
		var playback = false;

	  function changeCursor( element, tool ) {
	    element.style.cursor = tool.cursor;
	    var palette = document.querySelector('.palette[data-mode="' + mode + '"]');
	    if ( palette ) {
	      palette.style.cursor = tool.cursor;
	    }
	  }

		function createPalette( colors, length ) {
			if ( length === true || length > colors.length ) {
				length = colors.length;
			}
			var palette = document.createElement( 'div' );
			palette.classList.add( 'palette' );
			var list = document.createElement( 'ul' );
			// color pickers
			for ( var i = 0; i < length; i++ ) {
				var colorButton = document.createElement( 'li' );
				colorButton.setAttribute( 'data-color', i );
				colorButton.innerHTML = '<i class="fa fa-square"></i>';
				colorButton.style.color = colors[ i ].color;
				colorButton.addEventListener( 'click', function ( e ) {
					var element = e.target;
					while ( !element.hasAttribute( 'data-color' ) ) {
						element = element.parentElement;
					}
					colorIndex( parseInt( element.getAttribute( 'data-color' ) ) );
				} );
				colorButton.addEventListener( 'touchstart', function ( e ) {
					var element = e.target;
					while ( !element.hasAttribute( 'data-color' ) ) {
						element = element.parentElement;
					}
					colorIndex( parseInt( element.getAttribute( 'data-color' ) ) );
				} );
				list.appendChild( colorButton );
			}
	    // eraser
	    var eraserButton = document.createElement( 'li' );
			eraserButton.setAttribute( 'data-eraser', 'true' );
			var spongeImg = document.createElement( 'img' );
			spongeImg.src = eraser.src;
	    spongeImg.height = "24";
	    spongeImg.width = "24";
	    spongeImg.style.marginTop = '10px';
	    spongeImg.style.marginRight = '0';
	    spongeImg.style.marginBottom = '0';
	    spongeImg.style.marginLeft = '0';
			eraserButton.appendChild(spongeImg);
			eraserButton.addEventListener( 'click', function ( e ) {
				colorIndex( -1 );
			} );
			eraserButton.addEventListener( 'touchstart', function ( e ) {
				colorIndex( -1 );
			} );
			list.appendChild( eraserButton );

			palette.appendChild( list );
			return palette;
		}
		function switchBoard( boardIdx ) {
			selectBoard( boardIdx, true );
			// broadcast
			var message = new CustomEvent( messageType );
				message.content = {
				sender: 'chalkboard-plugin',
				type: 'selectboard',
				timestamp: Date.now() - slideStart,
				mode,
				board
			};
			document.dispatchEvent( message );	
		}

		function setupDrawingCanvas( id ) {
			var container = document.createElement( 'div' );
			container.id = drawingCanvas[ id ].id;
			container.classList.add( 'overlay' );
			container.classList.add( 'r-overlay' );
			container.setAttribute( 'data-prevent-swipe', 'true' );
			container.oncontextmenu = function () {
				return false;
			};

	    changeCursor( container, pens[ id ][ color[ id ] ] );

			drawingCanvas[ id ].width = window.innerWidth;
			drawingCanvas[ id ].height = window.innerHeight;
			drawingCanvas[ id ].scale = 1;
			drawingCanvas[ id ].xOffset = 0;
			drawingCanvas[ id ].yOffset = 0;

			if ( id == "0" ) {
				container.style.background = 'rgba(0,0,0,0)';
				container.style.zIndex = 24;
				container.style.opacity = 1;
				container.style.visibility = 'visible';
				container.style.pointerEvents = 'none';
				container.style['backdrop-filter'] = 'none';
				container.style['-webkit-backdrop-filter'] = 'none';

				document.querySelector( '.slides' );
				var aspectRatio = Reveal.getConfig().width / Reveal.getConfig().height;
				if ( drawingCanvas[ id ].width > drawingCanvas[ id ].height * aspectRatio ) {
					drawingCanvas[ id ].xOffset = ( drawingCanvas[ id ].width - drawingCanvas[ id ].height * aspectRatio ) / 2;
				} else if ( drawingCanvas[ id ].height > drawingCanvas[ id ].width / aspectRatio ) {
					drawingCanvas[ id ].yOffset = ( drawingCanvas[ id ].height - drawingCanvas[ id ].width / aspectRatio ) / 2;
				}

				if ( colorButtons ) {
					var palette = createPalette( boardmarkers, colorButtons );
	        palette.dataset.mode = id;
					palette.style.visibility = 'hidden'; // only show palette in drawing mode
					container.appendChild( palette );
				}
			} else {
				container.style.background = 'url("' + background[ id ] + '") repeat';
				container.style.zIndex = 26;
				container.style.opacity = 0;
				container.style.visibility = 'hidden';

				if ( colorButtons ) {
					var palette = createPalette( chalks, colorButtons );
	        palette.dataset.mode = id;
					container.appendChild( palette );
				}
				if ( boardHandle ) {
					var handle = document.createElement( 'div' );
					handle.classList.add( 'boardhandle' );
					handle.innerHTML = '<ul><li><a id="previousboard" href="#" title="Previous board"><i class="fas fa-chevron-up"></i></a></li><li><a id="nextboard" href="#" title="Next board"><i class="fas fa-chevron-down"></i></a></li></ul>';
					handle.querySelector( '#previousboard' ).addEventListener( 'click', function ( e ) {
						e.preventDefault();
						switchBoard( board - 1 );
					} );
					handle.querySelector( '#nextboard' ).addEventListener( 'click', function ( e ) {
						e.preventDefault();
						switchBoard( board + 1 );
					} );
					handle.querySelector( '#previousboard' ).addEventListener( 'touchstart', function ( e ) {
						e.preventDefault();
						switchBoard( board - 1 );
					} );
					handle.querySelector( '#nextboard' ).addEventListener( 'touchstart', function ( e ) {
						e.preventDefault();
						switchBoard( board + 1 );
					} );

					container.appendChild( handle );
				}
			}

			var canvas = document.createElement( 'canvas' );
			canvas.width = drawingCanvas[ id ].width;
			canvas.height = drawingCanvas[ id ].height;
			canvas.setAttribute( 'data-chalkboard', id );
	    changeCursor( canvas, pens[ id ][ color[ id ] ] );
			container.appendChild( canvas );
			drawingCanvas[ id ].canvas = canvas;

			drawingCanvas[ id ].context = canvas.getContext( '2d' );

			setupCanvasEvents( container );

			document.querySelector( '.reveal' ).appendChild( container );
			drawingCanvas[ id ].container = container;
		}


	/*****************************************************************
	 ** Storage
	 ******************************************************************/

		var storage = [ {
				width: Reveal.getConfig().width,
				height: Reveal.getConfig().height,
				data: []
			},
			{
				width: Reveal.getConfig().width,
				height: Reveal.getConfig().height,
				data: []
			}
		];

		var loaded = null;

		if ( config.storage ) {
			// Get chalkboard drawings from session storage
			loaded = initStorage( sessionStorage.getItem( config.storage ) );
		}

		if ( !loaded && config.src != null ) {
			// Get chalkboard drawings from the given file
			loadData( config.src );
		}

		/**
		 * Initialize storage.
		 */
		function initStorage( json ) {
			var success = false;
			try {
				var data = JSON.parse( json );
				for ( var id = 0; id < data.length; id++ ) {
					if ( drawingCanvas[ id ].width != data[ id ].width || drawingCanvas[ id ].height != data[ id ].height ) {
						drawingCanvas[ id ].scale = Math.min( drawingCanvas[ id ].width / data[ id ].width, drawingCanvas[ id ].height / data[ id ].height );
						drawingCanvas[ id ].xOffset = ( drawingCanvas[ id ].width - data[ id ].width * drawingCanvas[ id ].scale ) / 2;
						drawingCanvas[ id ].yOffset = ( drawingCanvas[ id ].height - data[ id ].height * drawingCanvas[ id ].scale ) / 2;
					}
					if ( config.readOnly ) {
						drawingCanvas[ id ].container.style.cursor = 'default';
						drawingCanvas[ id ].canvas.style.cursor = 'default';
					}
				}
				success = true;
				storage = data;
			} catch ( err ) {
				console.warn( "Cannot initialise storage!" );
			}
			return success;
		}


		/**
		 * Load data.
		 */
		function loadData( filename ) {
			var xhr = new XMLHttpRequest();
			xhr.onload = function () {
				if ( xhr.readyState === 4 && xhr.status != 404 ) {
					loaded = initStorage( xhr.responseText );
					updateStorage();
					console.log( "Drawings loaded from file" );
				} else {
					config.readOnly = undefined;
					readOnly = undefined;
					console.warn( 'Failed to get file ' + filename + '. ReadyState: ' + xhr.readyState + ', Status: ' + xhr.status );
					loaded = false;
				}
			};

			xhr.open( 'GET', filename, true );
			try {
				xhr.send();
			} catch ( error ) {
				config.readOnly = undefined;
				readOnly = undefined;
				console.warn( 'Failed to get file ' + filename + '. Make sure that the presentation and the file are served by a HTTP server and the file can be found there. ' + error );
				loaded = false;
			}
		}


		function storageChanged( now ) {
			if ( !now ) {
				// create or update timer
				if ( updateStorageTimeout ) {
					clearTimeout( updateStorageTimeout );
				}
				updateStorageTimeout = setTimeout( storageChanged, 1000, true);
			}
			else {
	// console.log("Update storage", updateStorageTimeout,  Date.now());
				updateStorage();
				updateStorageTimeout = null;
			}
		}

		function updateStorage() {
			var json = JSON.stringify( storage );
			if ( config.storage ) {
				sessionStorage.setItem( config.storage, json );
			}
			return json;
		}

		function recordEvent( event ) {
	//console.log(event);
			event.time = Date.now() - slideStart;
			if ( mode == 1 ) event.board = board;
			var slideData = getSlideData();
			var i = slideData.events.length;
			while ( i > 0 && event.time < slideData.events[ i - 1 ].time ) {
				i--;
			}
			slideData.events.splice( i, 0, event );
			slideData.duration = Math.max( slideData.duration, Date.now() - slideStart ) + 1;

			storageChanged();
		}

		/**
		 * Get data as json string.
		 */
		function getData() {
			// cleanup slide data without events
			for ( var id = 0; id < 2; id++ ) {
				for ( var i = storage[ id ].data.length - 1; i >= 0; i-- ) {
					if ( storage[ id ].data[ i ].events.length == 0 ) {
						storage[ id ].data.splice( i, 1 );
					}
				}
			}

			return updateStorage();
		}

		/**
		 * Replay a single stroke event received from an external source (e.g.
		 * instructor→student sync). Adds the event to storage for persistence
		 * and draws it immediately when the target slide is currently visible.
		 *
		 * @param {number} replayMode  0 = notes canvas, 1 = chalkboard
		 * @param {{h:number,v:number,f:number}} slide  Target slide indices
		 * @param {{type:string,x1?:number,y1?:number,x2?:number,y2?:number,
		 *           x?:number,y?:number,color?:number,board?:number,time?:number}} event
		 */
		function replayStroke( replayMode, slide, event ) {
			if ( replayMode !== 0 && replayMode !== 1 ) return;
			if ( !slide || !event ) return;

			// Find or create a storage entry for the target slide (without touching
			// the current slide, so Reveal.getCurrentSlide() is never needed here).
			var slideData = null;
			for ( var i = 0; i < storage[ replayMode ].data.length; i++ ) {
				var d = storage[ replayMode ].data[ i ];
				if ( d.slide.h === slide.h && d.slide.v === slide.v && d.slide.f === slide.f ) {
					slideData = d;
					break;
				}
			}
			if ( !slideData ) {
				// Always store at f:-1 — fragments share one drawing layer (see getSlideData).
				slideData = { slide: { h: slide.h, v: slide.v, f: -1 }, page: 0, events: [], duration: 0 };
				storage[ replayMode ].data.push( slideData );
			}

			var evt = Object.assign( { time: 0 }, event );
			slideData.events.push( evt );
			slideData.duration = Math.max( slideData.duration, evt.time || 0 ) + 1;
			storageChanged();

			// Draw immediately only when this slide is currently visible.
			if ( slideIndices.h !== slide.h || slideIndices.v !== slide.v ) return;

			var canvas = drawingCanvas[ replayMode ];
			var ctx = canvas.context;
			var s = canvas.scale;
			var xOff = canvas.xOffset;
			var yOff = canvas.yOffset;

			if ( event.type === 'draw' ) {
				draw[ replayMode ]( ctx,
					event.x1 * s + xOff, event.y1 * s + yOff,
					event.x2 * s + xOff, event.y2 * s + yOff,
					event.color
				);
			} else if ( event.type === 'erase' ) {
				eraseWithSponge( ctx, event.x * s + xOff, event.y * s + yOff );
			}
		}

		/**
		 * Replace the full drawing state from a JSON blob (getData() on the
		 * instructor side) and immediately redraw the current slide.
		 *
		 * @param {string} json  JSON string as returned by getData()
		 */
		function loadState( json ) {
			if ( initStorage( json ) ) {
				startPlayback( Infinity, mode );
			}
		}

		/**
		 * Download data.
		 */
		function downloadData() {
			var a = document.createElement( 'a' );
			document.body.appendChild( a );
			try {
				a.download = 'chalkboard.json';
				var blob = new Blob( [ getData() ], {
					type: 'application/json'
				} );
				a.href = window.URL.createObjectURL( blob );
			} catch ( error ) {
				// https://stackoverflow.com/a/6234804
				// escape data for proper handling of quotes and line breaks
				// in case malicious user gets a chance to craft the exception message
				error = String(error)
						.replace(/&/g, "&amp;")
						.replace(/</g, "&lt;")
						.replace(/>/g, "&gt;")
						.replace(/"/g, "&quot;")
						.replace(/'/g, "&#039;");
				a.innerHTML += ' (' + error + ')';
			}
			a.click();
			document.body.removeChild( a );
		}

		/**
		 * Returns data object for the slide with the given indices.
		 */
		function getSlideData( indices, id ) {
			if ( id == undefined ) id = mode;
			if ( !indices ) indices = slideIndices;
			var data;
			// Match on {h, v} only — fragment index is intentionally ignored so that
			// all fragment states of a slide share one drawing layer.  This prevents
			// blank-canvas bugs when navigating backward (Reveal enters the slide at
			// f=MAX rather than f=-1, which would miss entries stored at f=-1).
			for ( var i = 0; i < storage[ id ].data.length; i++ ) {
				if ( storage[ id ].data[ i ].slide.h === indices.h && storage[ id ].data[ i ].slide.v === indices.v ) {
					data = storage[ id ].data[ i ];
					return data;
				}
			}
			var page = Number( Reveal.getCurrentSlide().getAttribute('data-pdf-page-number') );
			storage[ id ].data.push( {
				slide: { h: indices.h, v: indices.v, f: -1 },
				page,
				events: [],
				duration: 0
			} );
			data = storage[ id ].data[ storage[ id ].data.length - 1 ];
			return data;
		}

		/**
		 * Returns maximum duration of slide playback for both modes
		 */
		function getSlideDuration( indices ) {
			if ( !indices ) indices = slideIndices;
			var duration = 0;
			for ( var id = 0; id < 2; id++ ) {
				for ( var i = 0; i < storage[ id ].data.length; i++ ) {
					// Match on {h, v} only — same as getSlideData, so backward navigation
					// (where Reveal enters at f=MAX rather than f=-1) still finds the entry.
					if ( storage[ id ].data[ i ].slide.h === indices.h && storage[ id ].data[ i ].slide.v === indices.v ) {
						duration = Math.max( duration, storage[ id ].data[ i ].duration );
						break;
					}
				}
			}
	//console.log( duration );
			return duration;
		}

	/*****************************************************************
	 ** Print
	 ******************************************************************/
		var printMode = ( /print-pdf/gi ).test( window.location.search );
	//console.log("createPrintout" + printMode)

		function addPageNumbers() {
			// determine page number for printouts with fragments serialised
			var slides = Reveal.getSlides();
			var page = 0;
			for ( var i=0; i < slides.length; i++) {
				slides[i].setAttribute('data-pdf-page-number',page.toString());
				// add number of fragments without fragment indices
				var count = slides[i].querySelectorAll('.fragment:not([data-fragment-index])').length;
				var fragments = slides[i].querySelectorAll('.fragment[data-fragment-index]');
				for ( var j=0; j < fragments.length; j++) {
					// increasenumber of fragments by highest fragment index (which start at 0)
					if ( Number(fragments[j].getAttribute('data-fragment-index')) + 1 > count ) {
						count = Number(fragments[j].getAttribute('data-fragment-index')) + 1;
					}
				}
				page += count + 1;
			}
		}

		function createPrintout() {
			//console.warn(Reveal.getTotalSlides(),Reveal.getSlidesElement());
			if ( storage[ 1 ].data.length == 0 ) return;
			console.log( 'Create printout(s) for ' + storage[ 1 ].data.length + " slides" );
			drawingCanvas[ 0 ].container.style.opacity = 0; // do not print notes canvas
			drawingCanvas[ 0 ].container.style.visibility = 'hidden';

			var patImg = new Image();
			patImg.onload = function () {
				var slides = Reveal.getSlides();
	//console.log(slides);
				for ( var i = storage[ 1 ].data.length - 1; i >= 0; i-- ) {
					console.log( 'Create printout for slide ' + storage[ 1 ].data[ i ].slide.h + '.' + storage[ 1 ].data[ i ].slide.v );
					var slideData = getSlideData( storage[ 1 ].data[ i ].slide, 1 );
					var drawings = createDrawings( slideData, patImg );
					addDrawings( slides[storage[ 1 ].data[ i ].page], drawings );

				}
	//			Reveal.sync();
			};
			patImg.src = background[ 1 ];
		}


		function cloneCanvas( oldCanvas ) {
			//create a new canvas
			var newCanvas = document.createElement( 'canvas' );
			var context = newCanvas.getContext( '2d' );
			//set dimensions
			newCanvas.width = oldCanvas.width;
			newCanvas.height = oldCanvas.height;
			//apply the old canvas to the new one
			context.drawImage( oldCanvas, 0, 0 );
			//return the new canvas
			return newCanvas;
		}

		function getCanvas( template, container, board ) {
			var idx = container.findIndex( element => element.board === board );
			if ( idx === -1 ) {
				var canvas = cloneCanvas( template );
				if ( !container.length ) {
					idx = 0;
					container.push( {
						board,
						canvas
					} );
				} else if ( board < container[ 0 ].board ) {
					idx = 0;
					container.unshift( {
						board,
						canvas
					} );
				} else if ( board > container[ container.length - 1 ].board ) {
					idx = container.length;
					container.push( {
						board,
						canvas
					} );
				}
			}

			return container[ idx ].canvas;
		}

		function createDrawings( slideData, patImg ) {
			var width = Reveal.getConfig().width;
			var height = Reveal.getConfig().height;
			var scale = 1;
			var xOffset = 0;
			var yOffset = 0;
			if ( width != storage[ 1 ].width || height != storage[ 1 ].height ) {
				scale = Math.min( width / storage[ 1 ].width, height / storage[ 1 ].height );
				xOffset = ( width - storage[ 1 ].width * scale ) / 2;
				yOffset = ( height - storage[ 1 ].height * scale ) / 2;
			}
			mode = 1;
			board = 0;
	//		console.log( 'Create printout(s) for slide ', slideData );

			var drawings = [];
			var template = document.createElement( 'canvas' );
			template.width = width;
			template.height = height;

			var imgCtx = template.getContext( '2d' );
			imgCtx.fillStyle = imgCtx.createPattern( patImg, 'repeat' );
			imgCtx.rect( 0, 0, width, height );
			imgCtx.fill();

			for ( var j = 0; j < slideData.events.length; j++ ) {
				switch ( slideData.events[ j ].type ) {
				case 'draw':
					draw[ 1 ]( getCanvas( template, drawings, board ).getContext( '2d' ),
						xOffset + slideData.events[ j ].x1 * scale,
						yOffset + slideData.events[ j ].y1 * scale,
						xOffset + slideData.events[ j ].x2 * scale,
						yOffset + slideData.events[ j ].y2 * scale,
						yOffset + slideData.events[ j ].color
					);
					break;
				case 'erase':
					eraseWithSponge( getCanvas( template, drawings, board ).getContext( '2d' ),
						xOffset + slideData.events[ j ].x * scale,
						yOffset + slideData.events[ j ].y * scale
					);
					break;
				case 'selectboard':
					selectBoard( slideData.events[ j ].board );
					break;
				case 'clear':
					getCanvas( template, drawings, board ).getContext( '2d' ).clearRect( 0, 0, width, height );
					getCanvas( template, drawings, board ).getContext( '2d' ).fill();
					break;
				}
			}

			drawings = drawings.sort( ( a, b ) => a.board > b.board && 1 || -1 );

			mode = 0;

			return drawings;
		}

		function addDrawings( slide, drawings ) {
			var parent = slide.parentElement.parentElement;
			var nextSlide = slide.parentElement.nextElementSibling;

			for ( var i = 0; i < drawings.length; i++ ) {
				var newPDFPage = document.createElement( 'div' );
				newPDFPage.classList.add( 'pdf-page' );
				newPDFPage.style.height = Reveal.getConfig().height;
				newPDFPage.append( drawings[ i ].canvas );
	//console.log("Add drawing", newPDFPage);
				if ( nextSlide != null ) {
					parent.insertBefore( newPDFPage, nextSlide );
				} else {
					parent.append( newPDFPage );
				}
			}
		}

		/*****************************************************************
		 ** Drawings
		 ******************************************************************/

		function drawWithBoardmarker( context, fromX, fromY, toX, toY, colorIdx ) {
			if ( colorIdx == undefined ) colorIdx = color[ mode ];
			context.lineWidth = boardmarkerWidth;
			context.lineCap = 'round';
			context.strokeStyle = boardmarkers[ colorIdx ].color;
			context.beginPath();
			context.moveTo( fromX, fromY );
			context.lineTo( toX, toY );
			context.stroke();
		}

		function drawWithChalk( context, fromX, fromY, toX, toY, colorIdx ) {
			if ( colorIdx == undefined ) colorIdx = color[ mode ];
			var brushDiameter = chalkWidth;
			context.lineWidth = brushDiameter;
			context.lineCap = 'round';
			context.fillStyle = chalks[ colorIdx ].color; // 'rgba(255,255,255,0.5)';
			context.strokeStyle = chalks[ colorIdx ].color;

			var opacity = 1.0;
			context.strokeStyle = context.strokeStyle.replace( /[\d\.]+\)$/g, opacity + ')' );
			context.beginPath();
			context.moveTo( fromX, fromY );
			context.lineTo( toX, toY );
			context.stroke();
			// Chalk Effect
			var length = Math.round( Math.sqrt( Math.pow( toX - fromX, 2 ) + Math.pow( toY - fromY, 2 ) ) / ( 5 / brushDiameter ) );
			var xUnit = ( toX - fromX ) / length;
			var yUnit = ( toY - fromY ) / length;
			for ( var i = 0; i < length; i++ ) {
				if ( chalkEffect > ( Math.random() * 0.9 ) ) {
					var xCurrent = fromX + ( i * xUnit );
					var yCurrent = fromY + ( i * yUnit );
					var xRandom = xCurrent + ( Math.random() - 0.5 ) * brushDiameter * 1.2;
					var yRandom = yCurrent + ( Math.random() - 0.5 ) * brushDiameter * 1.2;
					context.clearRect( xRandom, yRandom, Math.random() * 2 + 2, Math.random() + 1 );
				}
			}
		}
	 
		function eraseWithSponge( context, x, y ) {
			context.save();
			context.beginPath();
			context.arc( x + eraser.radius, y + eraser.radius, eraser.radius, 0, 2 * Math.PI, false );
			context.clip();
			context.clearRect( x - 1, y - 1, eraser.radius * 2 + 2, eraser.radius * 2 + 2 );
			context.restore();
			if ( mode == 1 && grid ) {
				redrawGrid( x + eraser.radius, y + eraser.radius, eraser.radius );
			}
		}


		/**
		 * Show an overlay for the chalkboard.
		 */
		function showChalkboard() {
	//console.log("showChalkboard");
			drawingCanvas[ 1 ].container.style.opacity = 1;
			drawingCanvas[ 1 ].container.style.visibility = 'visible';
			mode = 1;
		}


		/**
		 * Closes open chalkboard.
		 */
		function closeChalkboard() {
			drawingCanvas[ 1 ].container.style.opacity = 0;
			drawingCanvas[ 1 ].container.style.visibility = 'hidden';
			lastX = null;
			lastY = null;
			mode = 0;
		}

		/**
		 * Clear current canvas.
		 */
		function clearCanvas( id ) {
			if ( id == 0 ) {
				clearTimeout( slidechangeTimeout );
				if ( pendingTransitionEnd ) {
					pendingTransitionEnd.el.removeEventListener( 'transitionend', pendingTransitionEnd.fn );
					pendingTransitionEnd = null;
				}
			}
			drawingCanvas[ id ].context.clearRect( 0, 0, drawingCanvas[ id ].width, drawingCanvas[ id ].height );
			if ( id == 1 && grid ) drawGrid();
		}

		/**
		 * Draw grid on background
		 */
		function drawGrid() {
			var context = drawingCanvas[ 1 ].context;

			drawingCanvas[ 1 ].scale = Math.min( drawingCanvas[ 1 ].width / storage[ 1 ].width, drawingCanvas[ 1 ].height / storage[ 1 ].height );
			drawingCanvas[ 1 ].xOffset = ( drawingCanvas[ 1 ].width - storage[ 1 ].width * drawingCanvas[ 1 ].scale ) / 2;
			drawingCanvas[ 1 ].yOffset = ( drawingCanvas[ 1 ].height - storage[ 1 ].height * drawingCanvas[ 1 ].scale ) / 2;

			var scale = drawingCanvas[ 1 ].scale;
			drawingCanvas[ 1 ].xOffset;
			drawingCanvas[ 1 ].yOffset;

			var distance = grid.distance * scale;

			var fromX = drawingCanvas[ 1 ].width / 2 - distance / 2 - Math.floor( ( drawingCanvas[ 1 ].width - distance ) / 2 / distance ) * distance;
			for ( var x = fromX; x < drawingCanvas[ 1 ].width; x += distance ) {
				context.beginPath();
				context.lineWidth = grid.width * scale;
				context.lineCap = 'round';
				context.fillStyle = grid.color;
				context.strokeStyle = grid.color;
				context.moveTo( x, 0 );
				context.lineTo( x, drawingCanvas[ 1 ].height );
				context.stroke();
			}
			var fromY = drawingCanvas[ 1 ].height / 2 - distance / 2 - Math.floor( ( drawingCanvas[ 1 ].height - distance ) / 2 / distance ) * distance;

			for ( var y = fromY; y < drawingCanvas[ 1 ].height; y += distance ) {
				context.beginPath();
				context.lineWidth = grid.width * scale;
				context.lineCap = 'round';
				context.fillStyle = grid.color;
				context.strokeStyle = grid.color;
				context.moveTo( 0, y );
				context.lineTo( drawingCanvas[ 1 ].width, y );
				context.stroke();
			}
		}

		function redrawGrid( centerX, centerY, diameter ) {
			var context = drawingCanvas[ 1 ].context;

			drawingCanvas[ 1 ].scale = Math.min( drawingCanvas[ 1 ].width / storage[ 1 ].width, drawingCanvas[ 1 ].height / storage[ 1 ].height );
			drawingCanvas[ 1 ].xOffset = ( drawingCanvas[ 1 ].width - storage[ 1 ].width * drawingCanvas[ 1 ].scale ) / 2;
			drawingCanvas[ 1 ].yOffset = ( drawingCanvas[ 1 ].height - storage[ 1 ].height * drawingCanvas[ 1 ].scale ) / 2;

			var scale = drawingCanvas[ 1 ].scale;
			drawingCanvas[ 1 ].xOffset;
			drawingCanvas[ 1 ].yOffset;

			var distance = grid.distance * scale;

			var fromX = drawingCanvas[ 1 ].width / 2 - distance / 2 - Math.floor( ( drawingCanvas[ 1 ].width - distance ) / 2 / distance ) * distance;

			for ( var x = fromX + distance * Math.ceil( ( centerX - diameter - fromX ) / distance ); x <= fromX + distance * Math.floor( ( centerX + diameter - fromX ) / distance ); x += distance ) {
				context.beginPath();
				context.lineWidth = grid.width * scale;
				context.lineCap = 'round';
				context.fillStyle = grid.color;
				context.strokeStyle = grid.color;
				context.moveTo( x, centerY - Math.sqrt( diameter * diameter - ( centerX - x ) * ( centerX - x ) ) );
				context.lineTo( x, centerY + Math.sqrt( diameter * diameter - ( centerX - x ) * ( centerX - x ) ) );
				context.stroke();
			}
			var fromY = drawingCanvas[ 1 ].height / 2 - distance / 2 - Math.floor( ( drawingCanvas[ 1 ].height - distance ) / 2 / distance ) * distance;
			for ( var y = fromY + distance * Math.ceil( ( centerY - diameter - fromY ) / distance ); y <= fromY + distance * Math.floor( ( centerY + diameter - fromY ) / distance ); y += distance ) {
				context.beginPath();
				context.lineWidth = grid.width * scale;
				context.lineCap = 'round';
				context.fillStyle = grid.color;
				context.strokeStyle = grid.color;
				context.moveTo( centerX - Math.sqrt( diameter * diameter - ( centerY - y ) * ( centerY - y ) ), y );
				context.lineTo( centerX + Math.sqrt( diameter * diameter - ( centerY - y ) * ( centerY - y ) ), y );
				context.stroke();
			}
		}

		/**
		 * Set the  color
		 */
		function setColor( index, record ) {    
	 		// protect against out of bounds (this could happen when
	  	// replaying events recorded with different color settings).
	    if ( index >= pens[ mode ].length ) index = 0;

		  color[ mode ] = index;

	    if ( color[ mode ] < 0 ) {
	      // use eraser
	      changeCursor( drawingCanvas[ mode ].canvas, sponge );
	    }
	    else {
	      changeCursor( drawingCanvas[ mode ].canvas, pens[ mode ][ color[ mode ] ] );
	    }
		}

		/**
		 * Set the  board
		 */
		function selectBoard( boardIdx, record ) {
	//console.log("Set board",boardIdx);
			if ( board == boardIdx ) return;

			board = boardIdx;
			redrawChalkboard( boardIdx );
			if ( record ) {
				recordEvent( { type: 'selectboard' } );
			}
		}

		function redrawChalkboard( boardIdx ) {
			clearCanvas( 1 );
			var slideData = getSlideData( slideIndices, 1 );
			var index = 0;
			while ( index < slideData.events.length && slideData.events[ index ].time < Date.now() - slideStart ) {
				if ( boardIdx == slideData.events[ index ].board ) {
					playEvent( 1, slideData.events[ index ], Date.now() - slideStart );
				}

				index++;
			}
		}


		/**
		 * Forward cycle color
		 */
		function cycleColorNext() {
			color[ mode ] = ( color[ mode ] + 1 ) % pens[ mode ].length;
			return color[ mode ];
		}

		/**
		 * Backward cycle color
		 */
		function cycleColorPrev() {
			color[ mode ] = ( color[ mode ] + ( pens[ mode ].length - 1 ) ) % pens[ mode ].length;
			return color[ mode ];
		}

	/*****************************************************************
	 ** Broadcast
	 ******************************************************************/

		var eventQueue = [];

		document.addEventListener( 'received', function ( message ) {
			if ( message.content && message.content.sender == 'chalkboard-plugin' ) {
				// add message to queue
				eventQueue.push( message );
				console.log( JSON.stringify( message ) );
			}
			if ( eventQueue.length == 1 ) processQueue();
		} );

		function processQueue() {
			// take first message from queue
			var message = eventQueue.shift();

			// synchronize time with seminar host
			slideStart = Date.now() - message.content.timestamp;
			// set status
			if ( mode < message.content.mode ) {
				// open chalkboard
				showChalkboard();
			} else if ( mode > message.content.mode ) {
				// close chalkboard
				closeChalkboard();
			}
			if ( board != message.content.board ) {
				board = message.content.board;
				redrawChalkboard( board );
			}
			switch ( message.content.type ) {
			case 'showChalkboard':
				showChalkboard();
				break;
			case 'closeChalkboard':
				closeChalkboard();
				break;
			case 'erase':
				erasePoint( message.content.x, message.content.y );
				break;
			case 'draw':
				drawSegment( message.content.fromX, message.content.fromY, message.content.toX, message.content.toY, message.content.color );
				break;
			case 'clear':
				clearSlide();
				break;
			case 'selectboard':
				selectBoard( message.content.board, true );
				break;
			case 'resetSlide':
				resetSlideDrawings();
				break;
			case 'init':
				storage = message.content.storage;
				for ( var id = 0; id < 2; id++ ) {
					drawingCanvas[ id ].scale = Math.min( drawingCanvas[ id ].width / storage[ id ].width, drawingCanvas[ id ].height / storage[ id ].height );
					drawingCanvas[ id ].xOffset = ( drawingCanvas[ id ].width - storage[ id ].width * drawingCanvas[ id ].scale ) / 2;
					drawingCanvas[ id ].yOffset = ( drawingCanvas[ id ].height - storage[ id ].height * drawingCanvas[ id ].scale ) / 2;
				}
				clearCanvas( 0 );
				clearCanvas( 1 );
				if ( !playback ) {
					slidechangeTimeout = setTimeout( startPlayback, transition, getSlideDuration(), 0 );
				}
				if ( mode == 1 && message.content.mode == 0 ) {
					setTimeout( closeChalkboard, transition + 50 );
				}
				if ( mode == 0 && message.content.mode == 1 ) {
					setTimeout( showChalkboard, transition + 50 );
				}
				mode = message.content.mode;
				board = message.content.board;
				break;
			}

			// continue with next message if queued
			if ( eventQueue.length > 0 ) {
				processQueue();
			} else {
				storageChanged();
			}
		}

		document.addEventListener( 'welcome', function ( user ) {
			// broadcast storage
			var message = new CustomEvent( messageType );
			message.content = {
				sender: 'chalkboard-plugin',
				recipient: user.id,
				type: 'init',
				timestamp: Date.now() - slideStart,
				storage: storage,
				mode,
				board
			};
			document.dispatchEvent( message );
		} );

		/*****************************************************************
		 ** Playback
		 ******************************************************************/

		document.addEventListener( 'seekplayback', function ( event ) {
	//console.log('event seekplayback ' + event.timestamp);
			stopPlayback();
			if ( !playback || event.timestamp == 0 ) {
				// in other cases startplayback fires after seeked
				startPlayback( event.timestamp );
			}
			//console.log('seeked');
		} );


		document.addEventListener( 'startplayback', function ( event ) {
	//console.log('event startplayback ' + event.timestamp);
			stopPlayback();
			playback = true;
			startPlayback( event.timestamp );
		} );

		document.addEventListener( 'stopplayback', function ( event ) {
	//console.log('event stopplayback ' + (Date.now() - slideStart) );
			playback = false;
			stopPlayback();
		} );

		document.addEventListener( 'startrecording', function ( event ) {
	//console.log('event startrecording ' + event.timestamp);
			startRecording();
		} );


		function startRecording() {
			resetSlide( true );
			slideStart = Date.now();
		}

		function startPlayback( timestamp, finalMode ) {
	//console.log("playback " + timestamp );
			slideStart = Date.now() - timestamp;
			closeChalkboard();
			mode = 0;
			board = 0;
			for ( var id = 0; id < 2; id++ ) {
				clearCanvas( id );
				var slideData = getSlideData( slideIndices, id );
	//console.log( timestamp +" / " + JSON.stringify(slideData));
				var index = 0;
				while ( index < slideData.events.length && slideData.events[ index ].time < ( Date.now() - slideStart ) ) {
					playEvent( id, slideData.events[ index ], timestamp );
					index++;
				}

				while ( playback && index < slideData.events.length ) {
					timeouts[ id ].push( setTimeout( playEvent, slideData.events[ index ].time - ( Date.now() - slideStart ), id, slideData.events[ index ], timestamp ) );
					index++;
				}
			}
	//console.log("Mode: " + finalMode + "/" + mode );
			if ( finalMode != undefined ) {
				mode = finalMode;
			}
			if ( mode == 1 ) showChalkboard();
	//console.log("playback (ok)");

		}
		function stopPlayback() {
	//console.log("stopPlayback");
	//console.log("Timeouts: " + timeouts[0].length + "/"+ timeouts[1].length);
			for ( var id = 0; id < 2; id++ ) {
				for ( var i = 0; i < timeouts[ id ].length; i++ ) {
					clearTimeout( timeouts[ id ][ i ] );
				}
				timeouts[ id ] = [];
			}
		}
		function playEvent( id, event, timestamp ) {
	//console.log( timestamp +" / " + JSON.stringify(event));
	//console.log( id + ": " + timestamp +" / " +  event.time +" / " + event.type +" / " + mode );
			switch ( event.type ) {
			case 'open':
				if ( timestamp <= event.time ) {
					showChalkboard();
				} else {
					mode = 1;
				}

				break;
			case 'close':
				if ( timestamp < event.time ) {
					closeChalkboard();
				} else {
					mode = 0;
				}
				break;
			case 'clear':
				clearCanvas( id );
				break;
			case 'selectboard':
				selectBoard( event.board );
				break;
			case 'draw':
				drawLine( id, event);
				break;
			case 'erase':
				eraseCircle( id, event);
				break;
			}
		}
		function drawLine( id, event, timestamp ) {
			var ctx = drawingCanvas[ id ].context;
			var scale = drawingCanvas[ id ].scale;
			var xOffset = drawingCanvas[ id ].xOffset;
			var yOffset = drawingCanvas[ id ].yOffset;
			draw[ id ]( ctx, xOffset + event.x1 * scale, yOffset + event.y1 * scale, xOffset + event.x2 * scale, yOffset + event.y2 * scale, event.color );
		}
		function eraseCircle( id, event, timestamp ) {
			var ctx = drawingCanvas[ id ].context;
			var scale = drawingCanvas[ id ].scale;
			var xOffset = drawingCanvas[ id ].xOffset;
			var yOffset = drawingCanvas[ id ].yOffset;

			eraseWithSponge( ctx, xOffset + event.x * scale, yOffset + event.y * scale );
		}
		function startErasing( x, y ) {
			drawing = false;
			erasing = true;
			erasePoint( x, y );
		}

		function erasePoint( x, y ) {
			var ctx = drawingCanvas[ mode ].context;
			var scale = drawingCanvas[ mode ].scale;
			var xOffset = drawingCanvas[ mode ].xOffset;
			var yOffset = drawingCanvas[ mode ].yOffset;

			recordEvent( {
				type: 'erase',
				x,
				y
			} );

			if (
				x * scale + xOffset > 0 &&
				y * scale + yOffset > 0 &&
				x * scale + xOffset < drawingCanvas[ mode ].width &&
				y * scale + yOffset < drawingCanvas[ mode ].height
			) {
				eraseWithSponge( ctx, x * scale + xOffset, y * scale + yOffset );
			}
		}

		function stopErasing() {
			erasing = false;
		}

		function startDrawing( x, y ) {
			drawing = true;

			drawingCanvas[ mode ].context;
			var scale = drawingCanvas[ mode ].scale;
			var xOffset = drawingCanvas[ mode ].xOffset;
			var yOffset = drawingCanvas[ mode ].yOffset;
			lastX = x * scale + xOffset;
			lastY = y * scale + yOffset;
		}

		function drawSegment( fromX, fromY, toX, toY, colorIdx ) {
			var ctx = drawingCanvas[ mode ].context;
			var scale = drawingCanvas[ mode ].scale;
			var xOffset = drawingCanvas[ mode ].xOffset;
			var yOffset = drawingCanvas[ mode ].yOffset;

			recordEvent( {
				type: 'draw',
				color: colorIdx,
				x1: fromX,
				y1: fromY,
				x2: toX,
				y2: toY
			} );

			if (
				fromX * scale + xOffset > 0 &&
				fromY * scale + yOffset > 0 &&
				fromX * scale + xOffset < drawingCanvas[ mode ].width &&
				fromY * scale + yOffset < drawingCanvas[ mode ].height &&
				toX * scale + xOffset > 0 &&
				toY * scale + yOffset > 0 &&
				toX * scale + xOffset < drawingCanvas[ mode ].width &&
				toY * scale + yOffset < drawingCanvas[ mode ].height
			) {
				draw[ mode ]( ctx, fromX * scale + xOffset, fromY * scale + yOffset, toX * scale + xOffset, toY * scale + yOffset, colorIdx );
			}
		}

		function stopDrawing() {
			drawing = false;
		}


	/*****************************************************************
	 ** User interface
	 ******************************************************************/

		function setupCanvasEvents( canvas ) {
	// TODO: check all touchevents
			canvas.addEventListener( 'touchstart', function ( evt ) {
				evt.preventDefault();
	//console.log("Touch start");
				if ( !readOnly && evt.target.getAttribute( 'data-chalkboard' ) == mode ) {
					var scale = drawingCanvas[ mode ].scale;
					var xOffset = drawingCanvas[ mode ].xOffset;
					var yOffset = drawingCanvas[ mode ].yOffset;

					var touch = evt.touches[ 0 ];
					mouseX = touch.pageX;
					mouseY = touch.pageY;
	        if ( color[ mode ]  < 0 ) {
	          startErasing( ( mouseX - xOffset ) / scale, ( mouseY - yOffset ) / scale);
	        }
	        else {
	  				startDrawing( ( mouseX - xOffset ) / scale, ( mouseY - yOffset ) / scale );
	        }
				}
			}, passiveSupported ? {
				passive: false
			} : false );

			canvas.addEventListener( 'touchmove', function ( evt ) {
				evt.preventDefault();
	//console.log("Touch move");
				if ( drawing || erasing ) {
					var scale = drawingCanvas[ mode ].scale;
					var xOffset = drawingCanvas[ mode ].xOffset;
					var yOffset = drawingCanvas[ mode ].yOffset;

					var touch = evt.touches[ 0 ];
					mouseX = touch.pageX;
					mouseY = touch.pageY;

					if ( drawing ) {
						drawSegment( ( lastX - xOffset ) / scale, ( lastY - yOffset ) / scale, ( mouseX - xOffset ) / scale, ( mouseY - yOffset ) / scale, color[ mode ] );
						// broadcast
						var message = new CustomEvent( messageType );
						message.content = {
							sender: 'chalkboard-plugin',
							type: 'draw',
							timestamp: Date.now() - slideStart,
							mode,
							board,
							fromX: ( lastX - xOffset ) / scale,
							fromY: ( lastY - yOffset ) / scale,
							toX: ( mouseX - xOffset ) / scale,
							toY: ( mouseY - yOffset ) / scale,
							color: color[ mode ]
						};
						document.dispatchEvent( message );

						lastX = mouseX;
						lastY = mouseY;
					} else {
						erasePoint( ( mouseX - xOffset ) / scale, ( mouseY - yOffset ) / scale );
						// broadcast
						var message = new CustomEvent( messageType );
						message.content = {
							sender: 'chalkboard-plugin',
							type: 'erase',
							timestamp: Date.now() - slideStart,
							mode,
							board,
							x: ( mouseX - xOffset ) / scale,
							y: ( mouseY - yOffset ) / scale
						};
						document.dispatchEvent( message );
					}

				}
			}, false );


			canvas.addEventListener( 'touchend', function ( evt ) {
				evt.preventDefault();
				stopDrawing();
				stopErasing();
			}, false );

			canvas.addEventListener( 'mousedown', function ( evt ) {
				evt.preventDefault();
				if ( !readOnly && evt.target.getAttribute( 'data-chalkboard' ) == mode ) {
	//console.log( "mousedown: " + evt.button );
					var scale = drawingCanvas[ mode ].scale;
					var xOffset = drawingCanvas[ mode ].xOffset;
					var yOffset = drawingCanvas[ mode ].yOffset;

					mouseX = evt.pageX;
					mouseY = evt.pageY;

					if ( color[ mode ]  < 0 || evt.button == 2 || evt.button == 1 ) {
	          if ( color[ mode ]  >= 0 ) {
	            // show sponge
	            changeCursor( drawingCanvas[ mode ].canvas, sponge );
	          }
						startErasing( ( mouseX - xOffset ) / scale, ( mouseY - yOffset ) / scale );
						// broadcast
						var message = new CustomEvent( messageType );
						message.content = {
							sender: 'chalkboard-plugin',
							type: 'erase',
							timestamp: Date.now() - slideStart,
							mode,
							board,
							x: ( mouseX - xOffset ) / scale,
							y: ( mouseY - yOffset ) / scale
						};
						document.dispatchEvent( message );
					} else {
						startDrawing( ( mouseX - xOffset ) / scale, ( mouseY - yOffset ) / scale );
					}
				}
			} );

			canvas.addEventListener( 'mousemove', function ( evt ) {
				evt.preventDefault();
	//console.log("Mouse move");

				var scale = drawingCanvas[ mode ].scale;
				var xOffset = drawingCanvas[ mode ].xOffset;
				var yOffset = drawingCanvas[ mode ].yOffset;

				mouseX = evt.pageX;
				mouseY = evt.pageY;

				if ( drawing || erasing ) {
					var scale = drawingCanvas[ mode ].scale;
					var xOffset = drawingCanvas[ mode ].xOffset;
					var yOffset = drawingCanvas[ mode ].yOffset;

					mouseX = evt.pageX;
					mouseY = evt.pageY;

					if ( drawing ) {
						drawSegment( ( lastX - xOffset ) / scale, ( lastY - yOffset ) / scale, ( mouseX - xOffset ) / scale, ( mouseY - yOffset ) / scale, color[ mode ] );
						// broadcast
						var message = new CustomEvent( messageType );
						message.content = {
							sender: 'chalkboard-plugin',
							type: 'draw',
							timestamp: Date.now() - slideStart,
							mode,
							board,
							fromX: ( lastX - xOffset ) / scale,
							fromY: ( lastY - yOffset ) / scale,
							toX: ( mouseX - xOffset ) / scale,
							toY: ( mouseY - yOffset ) / scale,
							color: color[ mode ]
						};
						document.dispatchEvent( message );

						lastX = mouseX;
						lastY = mouseY;
					} else {
						erasePoint( ( mouseX - xOffset ) / scale, ( mouseY - yOffset ) / scale );
						// broadcast
						var message = new CustomEvent( messageType );
						message.content = {
							sender: 'chalkboard-plugin',
							type: 'erase',
							timestamp: Date.now() - slideStart,
							mode,
							board,
							x: ( mouseX - xOffset ) / scale,
							y: ( mouseY - yOffset ) / scale
						};
						document.dispatchEvent( message );
					}

				}
			} );


			canvas.addEventListener( 'mouseup', function ( evt ) {
				evt.preventDefault();
	      if ( color[ mode ] >= 0 ) {
	        changeCursor( drawingCanvas[ mode ].canvas, pens[ mode ][ color[ mode ] ] );
	      }
				if ( drawing || erasing ) {
					stopDrawing();
					stopErasing();
				}
			} );
		}

		function resize() {
	//console.log("resize");
			// Resize the canvas and draw everything again
			var timestamp = Date.now() - slideStart;
			if ( !playback ) {
				timestamp = getSlideDuration();
			}

	//console.log( drawingCanvas[0].scale + "/" + drawingCanvas[0].xOffset + "/" +drawingCanvas[0].yOffset );
			for ( var id = 0; id < 2; id++ ) {
				drawingCanvas[ id ].width = window.innerWidth;
				drawingCanvas[ id ].height = window.innerHeight;
				drawingCanvas[ id ].canvas.width = drawingCanvas[ id ].width;
				drawingCanvas[ id ].canvas.height = drawingCanvas[ id ].height;
				drawingCanvas[ id ].context.canvas.width = drawingCanvas[ id ].width;
				drawingCanvas[ id ].context.canvas.height = drawingCanvas[ id ].height;

				drawingCanvas[ id ].scale = Math.min( drawingCanvas[ id ].width / storage[ id ].width, drawingCanvas[ id ].height / storage[ id ].height );
				drawingCanvas[ id ].xOffset = ( drawingCanvas[ id ].width - storage[ id ].width * drawingCanvas[ id ].scale ) / 2;
				drawingCanvas[ id ].yOffset = ( drawingCanvas[ id ].height - storage[ id ].height * drawingCanvas[ id ].scale ) / 2;
	//console.log( drawingCanvas[id].scale + "/" + drawingCanvas[id].xOffset + "/" +drawingCanvas[id].yOffset );
			}
	//console.log( window.innerWidth + "/" + window.innerHeight);
			startPlayback( timestamp, mode);
		}

		Reveal.addEventListener( 'pdf-ready', function ( evt ) {
	//		console.log( "Create printouts when ready" );
			whenLoaded( createPrintout );
		});

		Reveal.addEventListener( 'ready', function ( evt ) {
	//console.log('ready');
			if ( !printMode ) {
				window.addEventListener( 'resize', resize );

				slideStart = Date.now() - getSlideDuration();
				slideIndices = Reveal.getIndices();
				if ( !playback ) {
					startPlayback( getSlideDuration(), 0 );
				}
				if ( Reveal.isAutoSliding() ) {
					var event = new CustomEvent( 'startplayback' );
					event.timestamp = 0;
					document.dispatchEvent( event );
				}
				updateStorage();
				whenReady( addPageNumbers );
			}
		} );
		Reveal.addEventListener( 'slidechanged', function ( evt ) {
	//		clearTimeout( slidechangeTimeout );
	//console.log('slidechanged');
			if ( !printMode ) {
				slideStart = Date.now() - getSlideDuration();
				slideIndices = Reveal.getIndices();
				closeChalkboard();
				board = 0;
				clearCanvas( 0 );
				clearCanvas( 1 );
				if ( !playback ) {
					var pendingDuration = getSlideDuration();
					var playbackFired = false;
					var transitionEl = Reveal.getCurrentSlide();
					var firePlayback = function() {
						if ( playbackFired ) return;
						playbackFired = true;
						clearTimeout( slidechangeTimeout );
						if ( pendingTransitionEnd ) {
							pendingTransitionEnd.el.removeEventListener( 'transitionend', pendingTransitionEnd.fn );
							pendingTransitionEnd = null;
						}
						startPlayback( pendingDuration, 0 );
					};
					var transitionEndHandler = function( e ) {
						if ( e.target !== transitionEl ) return;
						firePlayback();
					};
					transitionEl.addEventListener( 'transitionend', transitionEndHandler );
					pendingTransitionEnd = { el: transitionEl, fn: transitionEndHandler };
					slidechangeTimeout = setTimeout( firePlayback, transition );
				}
				if ( Reveal.isAutoSliding() ) {
					var event = new CustomEvent( 'startplayback' );
					event.timestamp = 0;
					document.dispatchEvent( event );
				}
			}
		} );
		Reveal.addEventListener( 'fragmentshown', function ( evt ) {
	//		clearTimeout( slidechangeTimeout );
	//console.log('fragmentshown');
			if ( !printMode ) {
				slideStart = Date.now() - getSlideDuration();
				slideIndices = Reveal.getIndices();
				closeChalkboard();
				board = 0;
				clearCanvas( 0 );
				clearCanvas( 1 );
				if ( Reveal.isAutoSliding() ) {
					var event = new CustomEvent( 'startplayback' );
					event.timestamp = 0;
					document.dispatchEvent( event );
				} else if ( !playback ) {
					startPlayback( getSlideDuration(), 0 );
	//				closeChalkboard();
				}
			}
		} );
		Reveal.addEventListener( 'fragmenthidden', function ( evt ) {
	//		clearTimeout( slidechangeTimeout );
	//console.log('fragmenthidden');
			if ( !printMode ) {
				slideStart = Date.now() - getSlideDuration();
				slideIndices = Reveal.getIndices();
				closeChalkboard();
				board = 0;
				clearCanvas( 0 );
				clearCanvas( 1 );
				if ( Reveal.isAutoSliding() ) {
					document.dispatchEvent( new CustomEvent( 'stopplayback' ) );
				} else if ( !playback ) {
					startPlayback( getSlideDuration() );
					closeChalkboard();
				}
			}
		} );

		Reveal.addEventListener( 'autoslideresumed', function ( evt ) {
	//console.log('autoslideresumed');
			var event = new CustomEvent( 'startplayback' );
			event.timestamp = 0;
			document.dispatchEvent( event );
		} );
		Reveal.addEventListener( 'autoslidepaused', function ( evt ) {
	//console.log('autoslidepaused');
			document.dispatchEvent( new CustomEvent( 'stopplayback' ) );

			// advance to end of slide
	//		closeChalkboard();
			startPlayback( getSlideDuration(), 0 );
		} );

		function toggleNotesCanvas() {
			if ( !readOnly ) {
				if ( mode == 1 ) {
					toggleChalkboard();
					notescanvas.style.background = background[ 0 ]; //'rgba(255,0,0,0.5)';
					notescanvas.style.pointerEvents = 'auto';
				}
				else {
					if ( notescanvas.style.pointerEvents != 'none' ) {
						// hide notes canvas
						if ( colorButtons ) {
							notescanvas.querySelector( '.palette' ).style.visibility = 'hidden';
						}
						notescanvas.style.background = 'rgba(0,0,0,0)';
						notescanvas.style.pointerEvents = 'none';
					}
					else {
						// show notes canvas
						if ( colorButtons ) {
							notescanvas.querySelector( '.palette' ).style.visibility = 'visible';
						}
						notescanvas.style.background = background[ 0 ]; //'rgba(255,0,0,0.5)';
						notescanvas.style.pointerEvents = 'auto';

						var idx = 0;
						if ( color[ mode ] ) {
							idx = color[ mode ];
						}

						setColor( idx);
					}
				}
			}
		}
		function toggleChalkboard() {
	//console.log("toggleChalkboard " + mode);
			if ( mode == 1 ) {
				if ( !readOnly ) {
					recordEvent( { type: 'close' } );
				}
				closeChalkboard();

				// broadcast
				var message = new CustomEvent( messageType );
				message.content = {
					sender: 'chalkboard-plugin',
					type: 'closeChalkboard',
					timestamp: Date.now() - slideStart,
					mode: 0,
					board
				};
				document.dispatchEvent( message );


			} else {
				showChalkboard();
				if ( !readOnly ) {
					recordEvent( { type: 'open' } );
					// broadcast
					var message = new CustomEvent( messageType );
					message.content = {
						sender: 'chalkboard-plugin',
						type: 'showChalkboard',
						timestamp: Date.now() - slideStart,
						mode: 1,
						board
					};
					document.dispatchEvent( message );

					var idx = 0;

					if ( rememberColor[ mode ] ) {
						idx = color[ mode ];
					}

					setColor( idx);
				}
			}
		}
		function clearSlide() {
			recordEvent( { type: 'clear' } );
			clearCanvas( mode );
		}

		function clear() {
			if ( !readOnly ) {
				clearSlide();
				// broadcast
				var message = new CustomEvent( messageType );
				message.content = {
					sender: 'chalkboard-plugin',
					type: 'clear',
					timestamp: Date.now() - slideStart,
					mode,
					board
				};
				document.dispatchEvent( message );
			}
		}
		function colorIndex( idx ) {
			if ( !readOnly ) {
				setColor( idx);
			}
		}

		function colorNext() {
			if ( !readOnly ) {
				let idx = cycleColorNext();
				setColor( idx);
			}
		}

		function colorPrev() {
			if ( !readOnly ) {
				let idx = cycleColorPrev();
				setColor( idx);
			}
		}

		function resetSlideDrawings() {
			slideStart = Date.now();
			closeChalkboard();

			clearCanvas( 0 );
			clearCanvas( 1 );

			mode = 1;
			var slideData = getSlideData();
			slideData.duration = 0;
			slideData.events = [];
			mode = 0;
			var slideData = getSlideData();
			slideData.duration = 0;
			slideData.events = [];

			updateStorage();
		}

		function resetSlide( force ) {
			var ok = force || confirm( "Please confirm to delete chalkboard drawings on this slide!" );
			if ( ok ) {
	//console.log("resetSlide ");
				stopPlayback();
				resetSlideDrawings();
				// broadcast
				var message = new CustomEvent( messageType );
				message.content = {
					sender: 'chalkboard-plugin',
					type: 'resetSlide',
					timestamp: Date.now() - slideStart,
					mode,
					board
				};
				document.dispatchEvent( message );
			}
		}
		function resetStorage( force ) {
			var ok = force || confirm( "Please confirm to delete all chalkboard drawings!" );
			if ( ok ) {
				stopPlayback();
				slideStart = Date.now();
				clearCanvas( 0 );
				clearCanvas( 1 );
				if ( mode == 1 ) {
					closeChalkboard();
				}

				storage = [ {
						width: Reveal.getConfig().width,
						height: Reveal.getConfig().height,
						data: []
					},
					{
						width: Reveal.getConfig().width,
						height: Reveal.getConfig().height,
						data: []
					}
				];

				if ( config.storage ) {
					sessionStorage.setItem( config.storage, null );
				}
				// broadcast
				var message = new CustomEvent( messageType );
				message.content = {
					sender: 'chalkboard-plugin',
					type: 'init',
					timestamp: Date.now() - slideStart,
					storage,
					mode,
					board
				};
				document.dispatchEvent( message );
			}
		}
		this.toggleNotesCanvas = toggleNotesCanvas;
		this.toggleChalkboard = toggleChalkboard;
		this.colorIndex = colorIndex;
		this.colorNext = colorNext;
		this.colorPrev = colorPrev;
		this.clear = clear;
		this.reset = resetSlide;
		this.resetAll = resetStorage;
		this.download = downloadData;
		this.updateStorage = updateStorage;
		this.getData = getData;
		this.replayStroke = replayStroke;
		this.loadState = loadState;
		this.configure = configure;


		for ( var key in keyBindings ) {
			if ( keyBindings[ key ] ) {
				Reveal.addKeyBinding( keyBindings[ key ], RevealChalkboard[ key ] );
			}
		}
		return this;
	};

	(function () {
	  const DEFAULT_STORYBOARD_CONFIG = {
	    reveal: null,
	    storyboardId: 'storyboard',
	    trackId: 'storyboard-track',
	    toggleKey: 'm',
	  };

	  function normalizeIndices(indices) {
	    return {
	      h: Number(indices?.h ?? 0),
	      v: Number(indices?.v ?? 0),
	      f: Number(indices?.f ?? -1),
	    };
	  }

	  function getSlideLabel(section, index) {
	    const heading = section.querySelector('h1, h2, h3');
	    const text = heading ? heading.textContent.trim() : `Slide ${index + 1}`;
	    return text.replace(/\s+/g, ' ');
	  }

	  function getStackChildLabel(section, hIndex, vIndex) {
	    const heading = section.querySelector('h1, h2, h3');
	    const text = heading ? heading.textContent.trim() : `Slide ${hIndex + 1}.${vIndex + 1}`;
	    return text.replace(/\s+/g, ' ');
	  }

	  function createSlidePreview(section) {
	    const sectionClone = section.cloneNode(true);
	    sectionClone.classList.remove('past', 'future', 'stack');
	    sectionClone.classList.add('present');
	    // Reveal.js sets inline transform/opacity on slides during transitions.
	    // Those inline styles beat CSS specificity and blank the preview, so clear them.
	    sectionClone.style.removeProperty('opacity');
	    sectionClone.style.removeProperty('visibility');
	    sectionClone.style.removeProperty('display');
	    sectionClone.style.removeProperty('transform');

	    sectionClone.querySelectorAll('.fragment').forEach((node) => {
	      node.classList.add('visible');
	    });

	    sectionClone.querySelectorAll('.yes-ring').forEach((node) => {
	      node.style.animation = 'none';
	      node.style.opacity = '0.45';
	    });

	    const scene = document.createElement('div');
	    scene.className = 'story-scene reveal';

	    const slides = document.createElement('div');
	    slides.className = 'slides';
	    slides.appendChild(sectionClone);
	    scene.appendChild(slides);

	    const preview = document.createElement('div');
	    preview.className = 'story-preview';
	    preview.appendChild(scene);
	    return preview;
	  }

	  function initRevealStoryboard(options = {}) {
	    const config = {
	      ...DEFAULT_STORYBOARD_CONFIG,
	      ...options,
	    };

	    const reveal = config.reveal || /** @type {any} */ (window).Reveal;
	    if (!reveal) return;

	    const storyboardId = config.storyboardId;
	    const trackId = config.trackId;
	    const toggleKey = (config.toggleKey || 'm').toLowerCase();

	    const storyboard = document.getElementById(storyboardId);
	    const storyboardTrack = document.getElementById(trackId);
	    if (!storyboard || !storyboardTrack) return;

	    // ── Boundary state ──────────────────────────────────────────────────────
	    let currentBoundaryIndex = null;
	    let currentReleasedRange = null;
	    let liveRegion;

	    function getRole() {
	      return window.RevealIframeSyncAPI?.getStatus()?.role ?? null;
	    }

	    // Inject boundary-specific CSS once (idempotent).
	    function injectBoundaryStyles() {
	      if (document.getElementById('reveal-storyboard-boundary-css')) return;
	      const style = document.createElement('style');
	      style.id = 'reveal-storyboard-boundary-css';
	      style.textContent = [
	        '.storyboard-draggable { cursor: grab; touch-action: pan-y; }',
	        '.storyboard-dragging { cursor: grabbing; user-select: none; }',
	        '.story-preview, .story-preview * { pointer-events: none !important; }',
	        '.story-thumb-wrap { position: relative; display: inline-flex; flex-shrink: 0; }',
	        '.story-thumb-wrap.story-stack-wrap { flex-direction: column; gap: 6px; }',
	        '.story-boundary-btn {',
	        '  position: absolute; bottom: 4px; right: 4px;',
	        '  width: 22px; height: 22px;',
	        '  background: rgba(0,0,0,0.6); border: 1px solid rgba(255,255,255,0.3);',
	        '  border-radius: 4px; color: #aaa; font-size: 12px;',
	        '  cursor: pointer; display: flex; align-items: center; justify-content: center;',
	        '  opacity: 0; transition: opacity 0.15s; z-index: 2;',
	        '}',
	        '.story-thumb-wrap:hover .story-boundary-btn,',
	        '.story-thumb-wrap:focus-within .story-boundary-btn,',
	        '.story-boundary-btn:focus { opacity: 1; }',
	        '.story-thumb-wrap.story-thumb-boundary .story-boundary-btn {',
	        '  opacity: 1; background: var(--cyan, #0ff); color: #000;',
	        '  border-color: var(--cyan, #0ff);',
	        '}',
	        '.story-thumb-wrap.story-thumb-boundary .story-thumb {',
	        '  border-color: var(--amber, #f90) !important;',
	        '  box-shadow: 0 0 0 1px rgba(255,153,0,0.35) inset;',
	        '}',
	        '.story-thumb-wrap.story-thumb-released .story-thumb {',
	        '  box-shadow: 0 0 0 8px rgba(0,200,160,0.34) inset;',
	        '  border-color: rgba(0,200,160,0.78);',
	        '}',
	        '.story-thumb-wrap.story-thumb-release-start .story-thumb {',
	        '  box-shadow: 0 0 0 16px rgba(0,200,160,0.40) inset;',
	        '}',
	        '.story-thumb-wrap.story-thumb-release-end .story-thumb {',
	        '  box-shadow: 0 0 0 16px rgba(0,200,160,0.40) inset;',
	        '}',
	        '.story-thumb-wrap.story-thumb-boundary.story-thumb-released .story-thumb {',
	        '  border-color: var(--amber, #f90) !important;',
	        '  box-shadow: 0 0 0 16px rgba(0,200,160,0.34) inset, 0 0 0 2px rgba(255,153,0,0.55) inset;',
	        '}',
	        '.story-thumb-wrap.story-thumb-boundary.story-thumb-release-start .story-thumb,',
	        '.story-thumb-wrap.story-thumb-boundary.story-thumb-release-end .story-thumb {',
	        '  border-color: var(--amber, #f90) !important;',
	        '  box-shadow: 0 0 0 16px rgba(0,200,160,0.34) inset, 0 0 0 4px rgba(255,153,0,0.68) inset;',
	        '}',
	        '.story-thumb-wrap.story-stack-wrap .story-thumb {',
	        '  margin-bottom: 0;',
	        '}',
	        '.story-stack-badge {',
	        '  position: absolute; top: 6px; right: 6px;',
	        '  z-index: 2; padding: 2px 6px; border-radius: 999px;',
	        '  background: rgba(0,0,0,0.65); color: #d5f5ff;',
	        '  font-size: 10px; letter-spacing: 0.04em; text-transform: uppercase;',
	        '}',
	        '.story-stack-meta {',
	        '  display: inline-flex; margin-left: 6px; opacity: 0.72;',
	        '  font-size: 11px;',
	        '}',
	        '.story-stack-children {',
	        '  display: flex; gap: 4px; flex-wrap: wrap; max-width: 100%;',
	        '}',
	        '.story-stack-child {',
	        '  min-width: 26px; height: 24px; padding: 0 8px;',
	        '  border-radius: 999px; border: 1px solid rgba(255,255,255,0.18);',
	        '  background: rgba(255,255,255,0.08); color: inherit;',
	        '  cursor: pointer; font-size: 11px;',
	        '}',
	        '.story-stack-child:hover, .story-stack-child:focus {',
	        '  border-color: rgba(255,255,255,0.42);',
	        '  background: rgba(255,255,255,0.14);',
	        '}',
	        '.story-stack-child.active {',
	        '  background: rgba(0,255,255,0.18);',
	        '  border-color: var(--cyan, #0ff);',
	        '}',
	      ].join('\n');
	      document.head.appendChild(style);
	    }

	    // Visually hidden live region appended to body (NOT inside storyboard which
	    // has aria-hidden="true" when closed — that would suppress announcements).
	    function createLiveRegion() {
	      const el = document.createElement('div');
	      el.setAttribute('role', 'status');
	      el.setAttribute('aria-live', 'polite');
	      el.setAttribute('aria-atomic', 'true');
	      el.style.cssText = [
	        'position:absolute',
	        'width:1px',
	        'height:1px',
	        'padding:0',
	        'margin:-1px',
	        'overflow:hidden',
	        'clip:rect(0,0,0,0)',
	        'white-space:nowrap',
	        'border:0',
	      ].join(';');
	      document.body.appendChild(el);
	      return el;
	    }

	    // Update the boundary marker visuals and announce the change.
	    function applyStoryboardRangeClasses() {
	      storyboardTrack.querySelectorAll('.story-thumb-wrap').forEach((wrap) => {
	        const slideH = Number(wrap.dataset.slideH ?? wrap.dataset.slide);
	        const isBoundary = currentBoundaryIndex !== null && slideH === currentBoundaryIndex;
	        const isReleased = currentReleasedRange
	          && slideH >= currentReleasedRange.startH
	          && slideH <= currentReleasedRange.endH;
	        const isReleaseStart = currentReleasedRange && slideH === currentReleasedRange.startH;
	        const isReleaseEnd = currentReleasedRange && slideH === currentReleasedRange.endH;

	        wrap.classList.toggle('story-thumb-boundary', isBoundary);
	        wrap.classList.toggle('story-thumb-released', !!isReleased);
	        wrap.classList.toggle('story-thumb-release-start', !!isReleaseStart);
	        wrap.classList.toggle('story-thumb-release-end', !!isReleaseEnd);

	        const btn = wrap.querySelector('.story-boundary-btn');
	        if (btn) btn.setAttribute('aria-pressed', isBoundary ? 'true' : 'false');
	      });
	    }

	    function updateBoundaryMarker(index, options = {}) {
	      const nextBoundaryIndex = (index != null && Number.isFinite(Number(index)))
	        ? Number(index)
	        : null;
	      const boundaryChanged = nextBoundaryIndex !== currentBoundaryIndex;

	      currentBoundaryIndex = nextBoundaryIndex;

	      applyStoryboardRangeClasses();

	      if (options.announce === false || !boundaryChanged || !liveRegion) {
	        return;
	      }

	      if (currentBoundaryIndex !== null) {
	        liveRegion.textContent = `Student boundary set to slide ${currentBoundaryIndex + 1}`;
	      } else {
	        liveRegion.textContent = 'Student boundary cleared';
	      }
	    }

	    function updateReleasedRange(range) {
	      if (range && Number.isFinite(Number(range.startH)) && Number.isFinite(Number(range.endH))) {
	        currentReleasedRange = {
	          startH: Number(range.startH),
	          endH: Number(range.endH),
	        };
	      } else {
	        currentReleasedRange = null;
	      }

	      applyStoryboardRangeClasses();
	    }

	    function initTrackDragScroll() {
	      const existingDragState = storyboardTrack.__syncDeckStoryboardDragState;
	      if (existingDragState && typeof existingDragState.cleanup === 'function') {
	        return existingDragState.cleanup;
	      }

	      const DRAG_THRESHOLD_PX = 6;
	      const dragAbortController = typeof AbortController === 'function'
	        ? new AbortController()
	        : null;
	      let activePointerId = null;
	      let dragStartX = 0;
	      let dragStartScrollLeft = 0;
	      let pointerDown = false;
	      let didDrag = false;
	      let suppressClick = false;
	      let suppressClickTimeoutId = null;

	      function addDragListener(target, type, handler, options = {}) {
	        const listenerOptions = dragAbortController
	          ? { ...options, signal: dragAbortController.signal }
	          : options;
	        target.addEventListener(type, handler, listenerOptions);
	      }

	      function resetPointerDrag() {
	        pointerDown = false;
	        didDrag = false;
	        activePointerId = null;
	        storyboardTrack.classList.remove('storyboard-dragging');
	      }

	      function cleanupPointerDrag() {
	        resetPointerDrag();
	        if (suppressClickTimeoutId !== null) {
	          clearTimeout(suppressClickTimeoutId);
	          suppressClickTimeoutId = null;
	          suppressClick = false;
	        }
	        storyboardTrack.classList.remove('storyboard-draggable');
	        if (dragAbortController) {
	          dragAbortController.abort();
	        }
	        delete storyboardTrack.__syncDeckStoryboardDragState;
	      }

	      storyboardTrack.__syncDeckStoryboardDragState = {
	        cleanup: cleanupPointerDrag,
	      };

	      storyboardTrack.classList.add('storyboard-draggable');

	      addDragListener(storyboardTrack, 'pointerdown', (event) => {
	        if (event.pointerType === 'mouse' && event.button !== 0) return;
	        // Ignore additional pointers while a drag is already in progress
	        // (e.g. a second finger on touch) to prevent mid-gesture state reset.
	        if (activePointerId !== null) return;
	        pointerDown = true;
	        didDrag = false;
	        activePointerId = event.pointerId;
	        dragStartX = event.clientX;
	        dragStartScrollLeft = storyboardTrack.scrollLeft;
	      });

	      addDragListener(window, 'pointermove', (event) => {
	        if (!pointerDown || event.pointerId !== activePointerId) return;

	        const pointerReleased = event.buttons === 0
	          || (event.pointerType !== 'mouse' && event.pressure === 0);
	        if (pointerReleased) {
	          resetPointerDrag();
	          return;
	        }

	        const deltaX = event.clientX - dragStartX;
	        if (!didDrag && Math.abs(deltaX) >= DRAG_THRESHOLD_PX) {
	          didDrag = true;
	          storyboardTrack.classList.add('storyboard-dragging');
	        }
	        if (!didDrag) return;

	        storyboardTrack.scrollLeft = dragStartScrollLeft - deltaX;
	        event.preventDefault();
	      });

	      function endPointerDrag(event) {
	        if (activePointerId == null || event.pointerId !== activePointerId) return;

	        if (didDrag) {
	          if (suppressClickTimeoutId !== null) {
	            clearTimeout(suppressClickTimeoutId);
	          }
	          suppressClick = true;
	          suppressClickTimeoutId = setTimeout(() => {
	            suppressClickTimeoutId = null;
	            suppressClick = false;
	          }, 0);
	        }

	        resetPointerDrag();
	      }

	      addDragListener(window, 'pointerup', endPointerDrag);
	      addDragListener(window, 'pointercancel', endPointerDrag);

	      addDragListener(window, 'blur', () => {
	        resetPointerDrag();
	      });

	      addDragListener(storyboardTrack, 'dragstart', (event) => {
	        event.preventDefault();
	      });

	      addDragListener(storyboardTrack, 'click', (event) => {
	        if (!suppressClick) return;
	        event.preventDefault();
	        event.stopPropagation();
	      }, { capture: true });

	      return cleanupPointerDrag;
	    }

	    injectBoundaryStyles();
	    liveRegion = createLiveRegion();
	    initTrackDragScroll();

	    // ── Slide data ──────────────────────────────────────────────────────────
	    const slideSections = Array.from(document.querySelectorAll('.reveal .slides > section'));

	    function getChildSections(section) {
	      return Array.from(section.children).filter((node) => node.tagName === 'SECTION');
	    }

	    function getStoryboardEntries() {
	      return slideSections.map((section, h) => {
	        const childSections = getChildSections(section);
	        const isStack = childSections.length > 0;
	        return {
	          h,
	          section,
	          isStack,
	          childSections: isStack ? childSections : [section],
	        };
	      });
	    }

	    function getSyncStatus() {
	      const syncApi = window.RevealIframeSyncAPI;
	      if (!syncApi || typeof syncApi.getStatus !== 'function') return null;
	      return syncApi.getStatus();
	    }

	    function getReleasedRange(status) {
	      const explicitRange = status?.releasedRegion;
	      if (explicitRange && Number.isFinite(Number(explicitRange.startH)) && Number.isFinite(Number(explicitRange.endH))) {
	        return {
	          startH: Number(explicitRange.startH),
	          endH: Number(explicitRange.endH),
	        };
	      }

	      if (!status?.studentBoundary) return null;

	      const boundaryH = Number(status.studentBoundary.h);
	      const currentH = Number(status.indices?.h ?? reveal.getIndices().h ?? 0);
	      if (!Number.isFinite(boundaryH) || !Number.isFinite(currentH)) return null;

	      return {
	        startH: Math.min(currentH, boundaryH),
	        endH: Math.max(currentH, boundaryH),
	      };
	    }

	    function getAllowedMaxSlideIndex() {
	      const lastIndex = Math.max(0, slideSections.length - 1);
	      const syncApi = window.RevealIframeSyncAPI;
	      if (!syncApi || typeof syncApi.getStatus !== 'function') return lastIndex;

	      const status = syncApi.getStatus();
	      if (!status) return lastIndex;

	      // Never restrict when:
	      //  - role is instructor (they can always see everything)
	      //  - forward navigation is explicitly allowed
	      //  - boundary was set locally (this iframe is the acting instructor, even
	      //    if its role was not yet upgraded to 'instructor' by the host)
	      if (status.role !== 'student' || status.capabilities?.canNavigateForward || status.boundaryIsLocal) {
	        return lastIndex;
	      }

	      // Only restrict when an explicit boundary has been set.
	      // Without a boundary (null), show all slides — navigation enforcement
	      // handles snap-back separately and avoids blanking at an arbitrary position.
	      if (status.studentBoundary == null) return lastIndex;
	      const boundaryH = Number(status.studentBoundary.h);
	      if (!Number.isFinite(boundaryH)) return lastIndex;
	      return Math.max(0, Math.min(lastIndex, boundaryH));
	    }

	    function renderStoryboard() {
	      storyboardTrack.innerHTML = '';
	      storyboardTrack.setAttribute('role', 'group');
	      storyboardTrack.setAttribute('aria-label', 'Slide storyboard');

	      const status = getSyncStatus();
	      const statusBoundaryH = status?.studentBoundary?.h;
	      updateBoundaryMarker(
	        statusBoundaryH != null ? Number(statusBoundaryH) : null,
	        { announce: false },
	      );
	      const activeIndices = normalizeIndices(reveal.getIndices());
	      const entries = getStoryboardEntries();
	      const allowedMaxIndex = getAllowedMaxSlideIndex();
	      const hiddenCount = Math.max(0, entries.length - (allowedMaxIndex + 1));
	      const isInstructor = getRole() === 'instructor';

	      entries.forEach((entry) => {
	        if (entry.h > allowedMaxIndex) return;

	        // Wrapper div — holds nav button + optional boundary button.
	        // data-slide on the wrapper is read by updateBoundaryMarker.
	        const wrap = document.createElement('div');
	        wrap.className = `story-thumb-wrap${entry.isStack ? ' story-stack-wrap' : ''}`;
	        wrap.dataset.slide = String(entry.h);
	        wrap.dataset.slideH = String(entry.h);

	        const previewV = (entry.isStack && activeIndices.h === entry.h)
	          ? Math.max(0, Math.min(entry.childSections.length - 1, activeIndices.v))
	          : 0;
	        const previewSection = entry.childSections[previewV] || entry.childSections[0];

	        // Navigation button (data-slide kept here too for updateStoryboardActive compat).
	        const button = document.createElement('button');
	        button.type = 'button';
	        button.className = 'story-thumb';
	        button.dataset.slide = String(entry.h);
	        button.dataset.slideH = String(entry.h);
	        button.setAttribute('aria-label', `Go to ${getSlideLabel(previewSection, entry.h)}`);

	        const num = document.createElement('span');
	        num.className = 'story-num';
	        num.textContent = String(entry.h + 1).padStart(2, '0');

	        const caption = document.createElement('span');
	        caption.className = 'story-caption';
	        caption.textContent = getSlideLabel(previewSection, entry.h);

	        button.appendChild(num);
	        button.appendChild(createSlidePreview(previewSection));
	        button.appendChild(caption);
	        if (entry.isStack) {
	          const badge = document.createElement('span');
	          badge.className = 'story-stack-badge';
	          badge.textContent = 'Stack';
	          button.appendChild(badge);

	          const meta = document.createElement('span');
	          meta.className = 'story-stack-meta';
	          meta.textContent = `${entry.childSections.length} slides`;
	          caption.appendChild(meta);
	        }
	        button.addEventListener('click', () => {
	          const currentIndices = normalizeIndices(reveal.getIndices());
	          const targetV = currentIndices.h === entry.h
	            ? Math.max(0, Math.min(entry.childSections.length - 1, currentIndices.v))
	            : 0;
	          reveal.slide(entry.h, entry.isStack ? targetV : 0);
	        });
	        wrap.appendChild(button);

	        if (entry.isStack) {
	          const childRail = document.createElement('div');
	          childRail.className = 'story-stack-children';
	          childRail.setAttribute('role', 'group');
	          childRail.setAttribute('aria-label', `Slides in stack ${entry.h + 1}`);

	          entry.childSections.forEach((childSection, v) => {
	            const childButton = document.createElement('button');
	            childButton.type = 'button';
	            childButton.className = 'story-stack-child';
	            childButton.dataset.slideH = String(entry.h);
	            childButton.dataset.slideV = String(v);
	            childButton.textContent = String(v + 1);
	            const childLabel = getStackChildLabel(childSection, entry.h, v);
	            childButton.title = childLabel;
	            childButton.setAttribute('aria-label', `Go to ${childLabel}`);
	            childButton.addEventListener('click', (event) => {
	              event.stopPropagation();
	              reveal.slide(entry.h, v);
	            });
	            childRail.appendChild(childButton);
	          });

	          wrap.appendChild(childRail);
	        }

	        // Boundary button — instructor only. Not rendered for students so
	        // there is nothing to accidentally activate.
	        if (isInstructor) {
	          const boundaryBtn = document.createElement('button');
	          boundaryBtn.type = 'button';
	          boundaryBtn.className = 'story-boundary-btn';
	          boundaryBtn.setAttribute('aria-label', `Set student boundary to slide ${entry.h + 1}`);
	          boundaryBtn.setAttribute('aria-pressed', 'false');
	          boundaryBtn.textContent = '\u2691'; // ⚑ flag
	          boundaryBtn.addEventListener('click', (e) => {
	            e.stopPropagation();
	            // Toggle: clicking the active boundary slide clears it.
	            const isClear = currentBoundaryIndex === entry.h;
	            window.dispatchEvent(new CustomEvent('reveal-storyboard-boundary-moved', {
	              detail: isClear ? { indices: null } : { indices: { h: entry.h, v: 0, f: -1 } },
	            }));
	          });
	          wrap.appendChild(boundaryBtn);
	        }

	        storyboardTrack.appendChild(wrap);
	      });

	      if (hiddenCount > 0) {
	        const lockedCard = document.createElement('div');
	        lockedCard.className = 'story-thumb story-thumb-locked';
	        lockedCard.setAttribute('aria-label', `${hiddenCount} additional slides are currently locked`);

	        const num = document.createElement('span');
	        num.className = 'story-num';
	        num.textContent = '🔒';

	        const body = document.createElement('div');
	        body.className = 'story-lock-body';
	        body.textContent = `+${hiddenCount} locked`;

	        const caption = document.createElement('span');
	        caption.className = 'story-caption';
	        caption.textContent = 'Host-controlled slides';

	        lockedCard.appendChild(num);
	        lockedCard.appendChild(body);
	        lockedCard.appendChild(caption);
	        storyboardTrack.appendChild(lockedCard);
	      }

	      updateReleasedRange(getReleasedRange(status));

	      // Reapply boundary marker after re-render (handles role-change refreshes).
	      if (currentBoundaryIndex !== null) {
	        updateBoundaryMarker(currentBoundaryIndex, { announce: false });
	      }
	    }

	    function updateStoryboardActive(indices) {
	      const active = normalizeIndices(indices);
	      const thumbs = storyboardTrack.querySelectorAll('.story-thumb');
	      thumbs.forEach((thumb) => {
	        const slideH = Number(thumb.dataset.slideH ?? thumb.dataset.slide);
	        thumb.classList.toggle('active', slideH === active.h);
	      });

	      const childButtons = storyboardTrack.querySelectorAll('.story-stack-child');
	      childButtons.forEach((button) => {
	        const slideH = Number(button.dataset.slideH);
	        const slideV = Number(button.dataset.slideV);
	        button.classList.toggle('active', slideH === active.h && slideV === active.v);
	      });

	      const activeThumb = storyboardTrack.querySelector('.story-thumb.active');
	      if (activeThumb) {
	        activeThumb.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
	      }
	    }

	    function toggleStoryboard() {
	      document.body.classList.toggle('storyboard-open');
	      const isOpen = document.body.classList.contains('storyboard-open');
	      storyboard.setAttribute('aria-hidden', isOpen ? 'false' : 'true');
	      reveal.layout();
	      // Notify reveal-iframe-sync (and any other listener) so the host can
	      // reflect the storyboard state in its own UI.
	      window.dispatchEvent(new CustomEvent('reveal-storyboard-changed', { detail: { open: isOpen } }));
	    }

	    function refreshStoryboard() {
	      renderStoryboard();
	      updateStoryboardActive(reveal.getIndices());
	    }

	    refreshStoryboard();

	    reveal.on('slidechanged', (event) => {
	      updateStoryboardActive({ h: event.indexh, v: event.indexv, f: -1 });
	      updateReleasedRange(getReleasedRange(getSyncStatus()));
	    });

	    window.addEventListener('reveal-iframesync-status', () => {
	      refreshStoryboard();
	    });

	    // M key (or configured toggleKey) opens/closes the storyboard.
	    document.addEventListener('keydown', (event) => {
	      const tagName = document.activeElement?.tagName;
	      if (tagName === 'INPUT' || tagName === 'TEXTAREA' || document.activeElement?.isContentEditable) return;
	      if (event.altKey || event.ctrlKey || event.metaKey) return;
	      if (event.key.toLowerCase() === toggleKey) {
	        event.preventDefault();
	        toggleStoryboard();
	      }
	    });

	    // Arrow Left/Right move focus between nav buttons when the storyboard is focused.
	    // Scoped to storyboardTrack so arrow keys only fire when inside the strip.
	    storyboardTrack.addEventListener('keydown', (e) => {
	      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
	      const activeEl = document.activeElement;
	      const focusWithinStoryboard = activeEl && storyboardTrack.contains(activeEl);
	      if (!focusWithinStoryboard) return;

	      const navBtns = Array.from(
	        storyboardTrack.querySelectorAll('button.story-thumb, button.story-stack-child'),
	      );
	      const cur = navBtns.indexOf(activeEl);
	      if (cur === -1) return;
	      e.preventDefault(); // prevent Reveal from consuming arrow keys
	      const next = e.key === 'ArrowRight'
	        ? Math.min(cur + 1, navBtns.length - 1)
	        : Math.max(cur - 1, 0);
	      navBtns[next].focus();
	      navBtns[next].scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
	    });

	    // Allow reveal-iframe-sync (and any other code) to drive the storyboard
	    // without a direct reference to toggleStoryboard().
	    // Used when the container site sends overview commands or setState with overview:true/false.
	    window.addEventListener('reveal-storyboard-toggle', () => {
	      toggleStoryboard();
	    });

	    window.addEventListener('reveal-storyboard-set', (event) => {
	      const shouldBeOpen = !!event.detail?.open;
	      const isOpen = document.body.classList.contains('storyboard-open');
	      if (shouldBeOpen !== isOpen) toggleStoryboard();
	    });

	    // Incoming boundary update from reveal-iframe-sync (triggered when host sends
	    // setStudentBoundary command to either instructor or student iframe).
	    window.addEventListener('reveal-storyboard-boundary-update', (event) => {
	      const h = event.detail?.indices?.h;
	      updateBoundaryMarker(h != null ? Number(h) : null);
	    });
	  }

	  window.initRevealStoryboard = initRevealStoryboard;
	})();

	/*
	 * RevealIframeSync
	 * Lightweight Reveal.js plugin for iframe-hosted instructor/student synchronization via postMessage.
	 *
	 * Usage:
	 * <script src="https://unpkg.com/reveal.js@5/dist/reveal.js"></script>
	 * <script src="../js/chalkboard/chalkboard.js"></script>
	 * <script src="js/reveal-iframe-sync.js"></script>
	 * <script>
	 * Reveal.initialize({
	 *   plugins: [ RevealChalkboard, RevealIframeSync ].filter(Boolean),
	 *   iframeSync: {
	 *     deckId: '2d-arrays',          // optional logical deck id
	 *     hostOrigin: '*',              // recommended: exact host origin in production
	 *     allowedOrigins: ['*'],        // origins accepted for inbound commands
	 *   }
	 * });
	 *
	 * Role note:
	 * The plugin always starts in 'standalone' mode until a host message or
	 * RevealIframeSyncAPI.setRole(...) explicitly promotes it to 'student' or
	 * 'instructor'. This avoids exposing managed-role UI in unmanaged contexts.
	 * </script>
	 */

	(function () {
	  const IFRAME_SYNC_VERSION = '2.2.0';
	  const NAV_LOCK_STYLE_ID = 'reveal-iframe-sync-nav-lock-styles';

	  const DEFAULTS = {
	    deckId: null,
	    hostOrigin: '*',
	    allowedOrigins: ['*'],
	    messageType: 'reveal-sync',
	    autoAnnounceReady: true,
	    devMode: false,
	    studentCanNavigateBack: true,
	    studentCanNavigateForward: false,
	    activityPreloadLookaheadSlides: 2,
	    lastFragmentIndicator: true,
	  };

	  function normalizeOrigin(origin) {
	    return origin || '*';
	  }

	  function isAllowedOrigin(origin, allowedOrigins) {
	    if (!Array.isArray(allowedOrigins) || allowedOrigins.length === 0) return false;
	    if (allowedOrigins.includes('*')) return true;
	    return allowedOrigins.includes(origin);
	  }

	  function buildMessage(ctx, action, payload) {
	    return {
	      type: ctx.config.messageType,
	      version: IFRAME_SYNC_VERSION,
	      action,
	      deckId: ctx.config.deckId,
	      role: ctx.state.role,
	      source: 'reveal-iframe-sync',
	      ts: Date.now(),
	      payload: payload || {},
	    };
	  }

	  function safePostToParent(ctx, action, payload) {
	    if (!window.parent || window.parent === window) return;
	    const message = buildMessage(ctx, action, payload);
	    window.parent.postMessage(message, normalizeOrigin(ctx.config.hostOrigin));
	  }

	  function normalizePresentationTitle(value) {
	    if (typeof value !== 'string') return null;
	    const trimmed = value.trim();
	    return trimmed ? trimmed : null;
	  }

	  function getPresentationMetadata() {
	    const title = normalizePresentationTitle(document.title);
	    if (!title) return {};
	    return { title };
	  }

	  function emitMetadata(ctx, options) {
	    const metadata = getPresentationMetadata();
	    const dedupeKey = JSON.stringify({
	      role: ctx.state.role,
	      payload: metadata,
	    });
	    const force = !!options?.force;
	    const hasMetadata = Object.keys(metadata).length > 0;

	    if (!hasMetadata && !force) return metadata;

	    if (!force && dedupeKey === ctx.state.lastPublishedMetadata) return metadata;

	    ctx.state.lastPublishedMetadata = dedupeKey;
	    safePostToParent(ctx, 'metadata', metadata);
	    return metadata;
	  }

	  function debugLog(...args) {
	  }

	  function readDevModeQueryFlag() {
	    try {
	      const params = new URLSearchParams(window.location.search);
	      const value = params.get('devmode') ?? params.get('syncdeckDevMode');
	      if (value == null) return false;
	      const normalized = String(value).trim().toLowerCase();
	      return normalized === '' || normalized === '1' || normalized === 'true' || normalized === 'yes' || normalized === 'on';
	    } catch {
	      return false;
	    }
	  }

	  function isDevModeEnabled(ctx) {
	    return !!ctx?.config?.devMode || readDevModeQueryFlag();
	  }

	  function logPreloadDebug(ctx, label, details) {
	    if (!isDevModeEnabled(ctx)) return;
	    console.log('[RevealIframeSync]', label, details);
	  }

	  function describeElement(element) {
	    if (!(element instanceof Element)) return null;
	    return {
	      tag: element.tagName,
	      id: element.id || null,
	      className: typeof element.className === 'string' ? element.className : null,
	      ariaLabel: element.getAttribute?.('aria-label') || null,
	    };
	  }

	  function ensureNavLockStyles() {
	    if (document.getElementById(NAV_LOCK_STYLE_ID)) return;

	    const style = document.createElement('style');
	    style.id = NAV_LOCK_STYLE_ID;
	    style.textContent = `
      .reveal .controls .navigate-left.disabled,
      .reveal .controls .navigate-right.disabled,
      .reveal .controls .navigate-up.disabled,
      .reveal .controls .navigate-down.disabled,
      .reveal .controls .navigate-left[aria-disabled="true"],
      .reveal .controls .navigate-right[aria-disabled="true"],
      .reveal .controls .navigate-up[aria-disabled="true"],
      .reveal .controls .navigate-down[aria-disabled="true"] {
        animation: none !important;
      }

      .reveal .controls .navigate-left.disabled.highlight,
      .reveal .controls .navigate-right.disabled.highlight,
      .reveal .controls .navigate-up.disabled.highlight,
      .reveal .controls .navigate-down.disabled.highlight,
      .reveal .controls .navigate-left[aria-disabled="true"].highlight,
      .reveal .controls .navigate-right[aria-disabled="true"].highlight,
      .reveal .controls .navigate-up[aria-disabled="true"].highlight,
      .reveal .controls .navigate-down[aria-disabled="true"].highlight {
        animation: none !important;
      }

      .reveal .controls [data-syncdeck-blocked="true"] {
        opacity: 0.18 !important;
        filter: saturate(0) !important;
        transform: none !important;
      }

      .reveal .controls [data-syncdeck-blocked="true"].highlight,
      .reveal .controls [data-syncdeck-blocked="true"].fragmented,
      .reveal .controls [data-syncdeck-blocked="true"].enabled {
        animation: none !important;
        opacity: 0.18 !important;
      }

      .reveal .controls [data-syncdeck-visible="false"] {
        visibility: hidden !important;
        opacity: 0 !important;
        pointer-events: none !important;
      }

      .reveal .controls [data-syncdeck-visible="true"] {
        visibility: visible !important;
        opacity: 1 !important;
      }

      .reveal .controls .navigate-left,
      .reveal .controls .navigate-right,
      .reveal .controls .navigate-up,
      .reveal .controls .navigate-down {
        transition: opacity 240ms ease;
      }

      .reveal .fragment.syncdeck-suppressed-future {
        opacity: 0 !important;
        visibility: hidden !important;
      }

      .syncdeck-fragment-boundary-cue {
        position: fixed;
        right: 18px;
        bottom: 42px;
        z-index: 2147483000;
        width: 45px;
        height: 12px;
        background:
          radial-gradient(circle, rgba(0, 0, 0, 0.82) 0 3.2px, rgba(255, 255, 255, 0.92) 3.7px 5.2px, transparent 5.7px)
          0 50% / 15px 12px repeat-x;
        filter: drop-shadow(0 0 5px rgba(0, 0, 0, 0.42));
        opacity: 0;
        visibility: hidden;
        transform: translateY(2px);
        transition: opacity 180ms ease, transform 180ms ease, visibility 180ms ease;
        pointer-events: none;
        user-select: none;
      }

      .syncdeck-fragment-boundary-cue[data-syncdeck-visible="true"] {
        opacity: 1;
        visibility: visible;
        transform: translateY(0);
      }

      .syncdeck-fragment-boundary-cue[data-syncdeck-complete="true"] {
        background:
          radial-gradient(circle, #f2c94c 0 3px, rgba(0, 0, 0, 0.82) 3.5px 4.5px, rgba(255, 255, 255, 0.9) 5px 5.8px, transparent 6.2px)
          0 50% / 15px 12px repeat-x;
      }

      @media (prefers-reduced-motion: reduce) {
        .syncdeck-fragment-boundary-cue {
          transition: none;
        }
      }
    `;

	    document.head.appendChild(style);
	  }

	  function currentDeckState(deck) {
	    return {
	      revealState: deck.getState(),
	      indices: deck.getIndices(),
	      paused: !!deck.isPaused?.(),
	      // Reflect the custom storyboard strip state rather than Reveal's native
	      // grid overview (which is always suppressed in this setup).
	      overview: document.body.classList.contains('storyboard-open'),
	    };
	  }

	  function normalizeIndices(indices) {
	    return {
	      h: Number(indices?.h ?? 0),
	      v: Number(indices?.v ?? 0),
	      f: Number(indices?.f ?? -1),
	    };
	  }

	  function normalizeBoundaryIndices(indices) {
	    const next = normalizeIndices(indices);
	    return {
	      h: next.h,
	      v: 0,
	      f: -1,
	    };
	  }

	  function compareIndices(a, b) {
	    const left = normalizeIndices(a);
	    const right = normalizeIndices(b);

	    if (left.h !== right.h) return left.h - right.h;
	    if (left.v !== right.v) return left.v - right.v;
	    return left.f - right.f;
	  }

	  function isSupportedRole(role) {
	    return role === 'student' || role === 'instructor' || role === 'standalone';
	  }

	  function resetBoundaryState(ctx) {
	    ctx.state.studentMaxIndices = titleSlideBoundary();
	    ctx.state.hasExplicitBoundary = false;
	    ctx.state.boundaryIsLocal = false;
	    ctx.state.exactStudentMaxIndices = null;
	    ctx.state.lastAllowedStudentIndices = titleSlideBoundary();
	    ctx.state.topSlideFragmentsByH = {};
	    ctx.state.releaseStartH = null;
	    ctx.state.releaseEndH = null;
	    window.dispatchEvent(new CustomEvent('reveal-storyboard-boundary-update', {
	      detail: { indices: getStudentBoundary(ctx) },
	    }));
	  }

	  function applyRoleChange(ctx, role, readyReason) {
	    if (!isSupportedRole(role)) return false;

	    if (ctx.state.standaloneControlRefreshTimer) {
	      clearTimeout(ctx.state.standaloneControlRefreshTimer);
	      ctx.state.standaloneControlRefreshTimer = null;
	    }

	    ctx.state.role = role;
	    ctx.state.pauseLockedByHost = false;
	    applyPauseLockUi(ctx);

	    if (ctx.state.role === 'student') {
	      // Reset boundary to title slide when demoting to student.
	      resetBoundaryState(ctx);
	      // Prevent student from drawing on the chalkboard canvas.
	      callChalkboard(ctx, 'configure', [{ readOnly: true }]);
	    } else if (ctx.state.role === 'standalone') {
	      // Solo mode should not retain host-controlled student boundaries.
	      resetBoundaryState(ctx);
	      // Standalone decks should regain full chalkboard control immediately.
	      callChalkboard(ctx, 'configure', [{ readOnly: false }]);
	    } else if (ctx.state.role === 'instructor') {
	      // Instructor role must also keep chalkboard input unrestricted.
	      callChalkboard(ctx, 'configure', [{ readOnly: false }]);
	    }

	    // Update navigation controls to reflect new role.
	    updateNavigationControls(ctx);
	    safePostToParent(ctx, 'roleChanged', { role: ctx.state.role });
	    announceReady(ctx, readyReason);
	    emitActivityRequestForCurrentSlide(ctx);
	    const preloadPayload = buildFutureActivityPreloadPayload(ctx);
	    emitActivityPreloadRequest(ctx, preloadPayload);
	    emitActivityBundlePreloadRequest(ctx, preloadPayload);

	    if (canBroadcastChalkboard(ctx)) {
	      // Broadcast the current drawing state immediately so the host can
	      // relay it onward when this role can author chalkboard state.
	      // Covers both first load and reloads —
	      // when sessionStorage is configured the plugin restores its drawings
	      // before setRole arrives, so downstream views get re-synced automatically.
	      const cbApi = chalkboardApi();
	      if (cbApi) {
	        safePostToParent(ctx, 'chalkboardState', { storage: cbApi.getData() });
	      }
	    }

	    return true;
	  }

	  function getRoleCapabilities(ctx) {
	    const isInstructor = ctx.state.role === 'instructor';
	    const isStandalone = ctx.state.role === 'standalone';
	    return {
	      canNavigateBack: (isInstructor || isStandalone) ? true : !!ctx.config.studentCanNavigateBack,
	      canNavigateForward: (isInstructor || isStandalone) ? true : !!ctx.config.studentCanNavigateForward,
	    };
	  }

	  function canBroadcastChalkboard(ctx) {
	    return ctx.state.role === 'instructor' || ctx.state.role === 'standalone';
	  }

	  function getStudentBoundary(ctx) {
	    if (!ctx.state.studentMaxIndices) return null;
	    if (ctx.state.role !== 'student' && !ctx.state.hasExplicitBoundary) return null;
	    return normalizeBoundaryIndices(ctx.state.studentMaxIndices);
	  }

	  function getDirectionalRoutes(deck) {
	    const routes = (typeof deck.availableRoutes === 'function')
	      ? (deck.availableRoutes() || {})
	      : {};
	    return {
	      hasLeft: !!routes.left,
	      hasRight: !!routes.right,
	      hasUp: !!routes.up,
	      hasDown: !!routes.down,
	    };
	  }

	  function topLevelSlideHasVerticalChildren(h) {
	    const topLevelSlides = document.querySelectorAll('.reveal .slides > section');
	    const topLevelSlide = topLevelSlides[Number(h)];
	    if (!topLevelSlide) return false;
	    return !!topLevelSlide.querySelector(':scope > section');
	  }

	  function getSlideElement(indices) {
	    const current = normalizeIndices(indices);
	    const topLevelSlides = document.querySelectorAll('.reveal .slides > section');
	    const topLevelSlide = topLevelSlides[Number(current.h)];
	    if (!topLevelSlide) return null;

	    const childSlides = topLevelSlide.querySelectorAll(':scope > section');
	    if (!childSlides.length) return topLevelSlide;
	    return childSlides[Math.max(0, Math.min(childSlides.length - 1, Number(current.v)))] || null;
	  }

	  function parseActivityOptions(rawOptions) {
	    if (typeof rawOptions !== 'string' || rawOptions.trim() === '') {
	      return {};
	    }

	    try {
	      const parsed = JSON.parse(rawOptions);
	      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
	        return {};
	      }
	      return parsed;
	    } catch {
	      return {};
	    }
	  }

	  function normalizeActivityTrigger(rawTrigger) {
	    if (typeof rawTrigger !== 'string') {
	      return 'slide-enter';
	    }

	    const trimmedTrigger = rawTrigger.trim();
	    return trimmedTrigger || 'slide-enter';
	  }

	  function normalizeActivityPreloadLookahead(rawValue) {
	    const value = Number(rawValue);
	    if (!Number.isFinite(value) || value <= 0) {
	      return 0;
	    }

	    return Math.floor(value);
	  }

	  function buildActivityRequestPayload(slide, indices) {
	    if (!(slide instanceof Element)) return null;

	    const activityId = slide.getAttribute('data-activity-id');
	    if (typeof activityId !== 'string' || activityId.trim() === '') {
	      return null;
	    }

	    const resolvedIndices = normalizeIndices(indices);
	    const explicitInstanceKey = slide.getAttribute('data-activity-instance-key');
	    const instanceKey = typeof explicitInstanceKey === 'string' && explicitInstanceKey.trim() !== ''
	      ? explicitInstanceKey.trim()
	      : `${activityId.trim()}:${resolvedIndices.h}:${resolvedIndices.v}`;

	    return {
	      activityId: activityId.trim(),
	      indices: resolvedIndices,
	      instanceKey,
	      activityOptions: parseActivityOptions(slide.getAttribute('data-activity-options')),
	      trigger: normalizeActivityTrigger(slide.getAttribute('data-activity-trigger')),
	    };
	  }

	  function collectRequestInstanceKeys(request) {
	    if (!request) return [];

	    const stackRequests = Array.isArray(request.stackRequests) ? request.stackRequests : [];
	    return [
	      request.instanceKey,
	      ...stackRequests.map((entry) => entry.instanceKey),
	    ].filter((value) => typeof value === 'string' && value !== '');
	  }

	  function getActivityRequestForSlideIndices(indices, options) {
	    const resolvedIndices = normalizeIndices(indices);
	    const resolvedOptions = options || {};
	    const slide = resolvedOptions.slide || getSlideElement(resolvedIndices);
	    const primaryRequest = buildActivityRequestPayload(slide, resolvedIndices);
	    if (!primaryRequest) return null;

	    const topLevelSlides = document.querySelectorAll('.reveal .slides > section');
	    const topLevelSlide = topLevelSlides[resolvedIndices.h];
	    const childSlides = Array.from(topLevelSlide?.querySelectorAll(':scope > section') || []);
	    if (!childSlides.length) {
	      return primaryRequest;
	    }

	    const stackRequests = childSlides
	      .map((slide, childIndex) => buildActivityRequestPayload(slide, {
	        h: resolvedIndices.h,
	        v: childIndex,
	        f: childIndex === resolvedIndices.v ? resolvedIndices.f : -1,
	      }))
	      .filter((request) => request && request.instanceKey !== primaryRequest.instanceKey);

	    if (!stackRequests.length) {
	      return primaryRequest;
	    }

	    return {
	      ...primaryRequest,
	      stackRequests,
	    };
	  }

	  function getActivityRequestForCurrentSlide(ctx) {
	    const currentIndices = normalizeIndices(ctx.deck.getIndices());
	    const currentSlide = ctx.deck.getCurrentSlide?.() || getSlideElement(currentIndices);
	    return getActivityRequestForSlideIndices(currentIndices, { slide: currentSlide });
	  }

	  function emitActivityRequestForCurrentSlide(ctx) {
	    if (ctx.state.role === 'student') return false;

	    const payload = getActivityRequestForCurrentSlide(ctx);
	    if (!payload) return false;

	    safePostToParent(ctx, 'activityRequest', payload);
	    return true;
	  }

	  function stepIndicesNextSlide(indices) {
	    const current = normalizeIndices(indices);
	    const topLevelSlideCount = getTopLevelSlideCount();
	    if (topLevelSlideCount <= 0) return null;

	    const childSlideCount = getChildSlideCount(current.h);
	    if (childSlideCount > 0 && current.v < childSlideCount - 1) {
	      return { h: current.h, v: current.v + 1, f: -1 };
	    }

	    if (current.h >= topLevelSlideCount - 1) {
	      return null;
	    }

	    return {
	      h: current.h + 1,
	      v: 0,
	      f: -1,
	    };
	  }

	  function collectFutureActivityRequests(ctx, lookaheadSlides) {
	    if (lookaheadSlides <= 0) return [];

	    const seenInstanceKeys = new Set(collectRequestInstanceKeys(getActivityRequestForCurrentSlide(ctx)));
	    const requests = [];
	    let cursor = normalizeIndices(ctx.deck.getIndices());

	    for (let index = 0; index < lookaheadSlides; index += 1) {
	      cursor = stepIndicesNextSlide(cursor);
	      if (!cursor) break;

	      const request = getActivityRequestForSlideIndices(cursor);
	      if (!request) continue;

	      if (seenInstanceKeys.has(request.instanceKey)) {
	        collectRequestInstanceKeys(request).forEach((key) => {
	          seenInstanceKeys.add(key);
	        });
	        continue;
	      }

	      requests.push(request);
	      collectRequestInstanceKeys(request).forEach((key) => {
	        seenInstanceKeys.add(key);
	      });
	    }

	    return requests;
	  }

	  function buildFutureActivityPreloadPayload(ctx) {
	    const lookaheadSlides = normalizeActivityPreloadLookahead(ctx.config.activityPreloadLookaheadSlides);
	    if (lookaheadSlides <= 0) return null;

	    const requests = collectFutureActivityRequests(ctx, lookaheadSlides);
	    if (!requests.length) return null;

	    return {
	      indices: normalizeIndices(ctx.deck.getIndices()),
	      lookaheadSlides,
	      requests,
	    };
	  }

	  function emitActivityPreloadRequest(ctx, payload) {
	    if (ctx.state.role === 'student') return false;
	    if (!payload) return false;
	    safePostToParent(ctx, 'activityPreloadRequest', payload);
	    logPreloadDebug(ctx, 'preload:request', {
	      action: 'activityPreloadRequest',
	      role: ctx.state.role,
	      payload,
	    });
	    return true;
	  }

	  function emitActivityBundlePreloadRequest(ctx, payload) {
	    if (!payload) return false;
	    safePostToParent(ctx, 'activityBundlePreloadRequest', payload);
	    logPreloadDebug(ctx, 'preload:request', {
	      action: 'activityBundlePreloadRequest',
	      role: ctx.state.role,
	      payload,
	    });
	    return true;
	  }

	  function getTopLevelSlideCount() {
	    return document.querySelectorAll('.reveal .slides > section').length;
	  }

	  function getChildSlideCount(h) {
	    const topLevelSlides = document.querySelectorAll('.reveal .slides > section');
	    const topLevelSlide = topLevelSlides[Number(h)];
	    if (!topLevelSlide) return 0;
	    return topLevelSlide.querySelectorAll(':scope > section').length;
	  }

	  function getFragmentCount(indices) {
	    const slide = getSlideElement(indices);
	    if (!slide) return 0;
	    // Count fragment steps, not elements: fragments sharing a
	    // data-fragment-index reveal together as a single step.
	    const steps = new Set();
	    let unindexed = 0;
	    slide.querySelectorAll('.fragment').forEach((fragment) => {
	      const index = fragment.getAttribute('data-fragment-index');
	      if (index === null || index === '') unindexed += 1;
	      else steps.add(index);
	    });
	    return steps.size + unindexed;
	  }

	  function buildFragmentBoundaryPayload(ctx) {
	    const indices = normalizeIndices(ctx.deck.getIndices());
	    const fragmentCount = getFragmentCount(indices);
	    const hasFragments = fragmentCount > 0;
	    const fragmentIndex = hasFragments
	      ? Math.max(-1, Math.min(fragmentCount - 1, indices.f))
	      : -1;

	    return {
	      role: ctx.state.role,
	      indices,
	      hasFragments,
	      fragmentIndex,
	      fragmentCount,
	      visibleFragmentCount: hasFragments ? Math.max(0, fragmentIndex + 1) : 0,
	      beforeFirstFragment: hasFragments && fragmentIndex < 0,
	      atFirstFragment: hasFragments && fragmentIndex === 0,
	      atLastFragment: hasFragments && fragmentIndex >= fragmentCount - 1,
	      nextWillChangeSlide: !hasFragments || fragmentIndex >= fragmentCount - 1,
	    };
	  }

	  function ensureFragmentBoundaryCue(ctx) {
	    if (ctx.state.fragmentBoundaryCueEl?.isConnected) return ctx.state.fragmentBoundaryCueEl;

	    const cue = document.createElement('div');
	    cue.className = 'syncdeck-fragment-boundary-cue';
	    cue.setAttribute('data-syncdeck-fragment-boundary-cue', 'true');
	    cue.setAttribute('data-syncdeck-visible', 'false');
	    cue.setAttribute('aria-hidden', 'true');
	    document.body.appendChild(cue);
	    ctx.state.fragmentBoundaryCueEl = cue;
	    return cue;
	  }

	  function updateFragmentBoundaryState(ctx, options) {
	    const detail = buildFragmentBoundaryPayload(ctx);
	    const indicatorEnabled = ctx.config.lastFragmentIndicator !== false;
	    const shouldShowCue = indicatorEnabled
	      && detail.hasFragments;
	    const cue = indicatorEnabled ? ensureFragmentBoundaryCue(ctx) : ctx.state.fragmentBoundaryCueEl;

	    document.body?.setAttribute('data-syncdeck-fragment-boundary', detail.atLastFragment ? 'last' : 'none');
	    document.body?.setAttribute('data-syncdeck-last-fragment', detail.atLastFragment ? 'true' : 'false');

	    if (cue) {
	      cue.setAttribute('data-syncdeck-visible', shouldShowCue ? 'true' : 'false');
	      cue.setAttribute('data-syncdeck-complete', detail.atLastFragment ? 'true' : 'false');
	      cue.setAttribute('aria-hidden', 'true');
	    }

	    const signature = JSON.stringify(detail);
	    if (signature !== ctx.state.lastFragmentBoundarySignature) {
	      ctx.state.lastFragmentBoundarySignature = signature;
	      window.dispatchEvent(new CustomEvent('syncdeck-fragment-boundary-change', { detail }));
	    }

	    return detail;
	  }

	  function stepIndicesNext(indices) {
	    const current = normalizeIndices(indices);
	    const fragmentCount = getFragmentCount(current);
	    if (current.f < fragmentCount - 1) {
	      return { h: current.h, v: current.v, f: current.f + 1 };
	    }

	    const childSlideCount = getChildSlideCount(current.h);
	    if (childSlideCount > 0 && current.v < childSlideCount - 1) {
	      return { h: current.h, v: current.v + 1, f: -1 };
	    }

	    return {
	      h: Math.min(getTopLevelSlideCount() - 1, current.h + 1),
	      v: 0,
	      f: -1,
	    };
	  }

	  function stepIndicesPrev(indices) {
	    const current = normalizeIndices(indices);
	    if (current.f > -1) {
	      return { h: current.h, v: current.v, f: current.f - 1 };
	    }

	    const childSlideCount = getChildSlideCount(current.h);
	    if (childSlideCount > 0 && current.v > 0) {
	      const prevV = current.v - 1;
	      return {
	        h: current.h,
	        v: prevV,
	        f: getFragmentCount({ h: current.h, v: prevV, f: -1 }) - 1,
	      };
	    }

	    if (current.h <= 0) {
	      return { h: 0, v: 0, f: -1 };
	    }

	    const prevH = current.h - 1;
	    const prevChildCount = getChildSlideCount(prevH);
	    const prevV = prevChildCount > 0 ? prevChildCount - 1 : 0;
	    return {
	      h: prevH,
	      v: prevV,
	      f: getFragmentCount({ h: prevH, v: prevV, f: -1 }) - 1,
	    };
	  }

	  function revealAllFragmentsIndexForSlide(indices) {
	    const slide = getSlideElement(indices);
	    if (!slide) return -1;
	    const fragments = slide.querySelectorAll('.fragment');
	    return fragments.length ? fragments.length - 1 : -1;
	  }

	  function hasExplicitHorizontalReleaseRange(ctx) {
	    if (ctx.state.role !== 'student' || !ctx.state.hasExplicitBoundary) {
	      return false;
	    }
	    if (!Number.isFinite(ctx.state.releaseStartH) || !Number.isFinite(ctx.state.releaseEndH)) {
	      return false;
	    }
	    return Number(ctx.state.releaseStartH) !== Number(ctx.state.releaseEndH);
	  }

	  function isStudentReleasedFlatSlide(ctx, indices) {
	    const current = normalizeIndices(indices);
	    if (ctx.state.role !== 'student' || current.v !== 0) {
	      return false;
	    }
	    if (!hasExplicitHorizontalReleaseRange(ctx)) {
	      return false;
	    }

	    const startH = Math.min(Number(ctx.state.releaseStartH), Number(ctx.state.releaseEndH));
	    const endH = Math.max(Number(ctx.state.releaseStartH), Number(ctx.state.releaseEndH));
	    if (current.h < startH || current.h > endH) {
	      return false;
	    }

	    const exactBoundary = exactTopSlideBoundary(ctx);
	    return !(exactBoundary && exactBoundary.h === current.h);
	  }

	  function normalizeStudentVisibleIndices(ctx, indices) {
	    const current = normalizeIndices(indices);
	    if (ctx.state.role !== 'student') {
	      return current;
	    }

	    if (current.v > 0) {
	      return {
	        h: current.h,
	        v: current.v,
	        f: revealAllFragmentsIndexForSlide(current),
	      };
	    }

	    if (isStudentReleasedFlatSlide(ctx, current)) {
	      return {
	        h: current.h,
	        v: current.v,
	        f: revealAllFragmentsIndexForSlide(current),
	      };
	    }

	    return current;
	  }

	  function rememberTopSlideFragment(ctx, indices) {
	    const current = normalizeIndices(indices ?? ctx.deck.getIndices());
	    if (current.v !== 0) return;
	    if (!topLevelSlideHasVerticalChildren(current.h)) return;
	    ctx.state.topSlideFragmentsByH[current.h] = current.f;
	  }

	  function resolveTopSlideReturnFragment(ctx, h) {
	    const exactBoundary = exactTopSlideBoundary(ctx);
	    if (exactBoundary && exactBoundary.h === Number(h)) {
	      return exactBoundary.f;
	    }

	    const remembered = ctx.state.topSlideFragmentsByH?.[Number(h)];
	    return Number.isFinite(Number(remembered)) ? Number(remembered) : -1;
	  }

	  function suppressFutureFragmentsOnSlide(slide, currentFragmentIndex) {
	    if (!slide) return;
	    const fragments = Array.from(slide.querySelectorAll('.fragment'));
	    fragments.forEach((fragment, index) => {
	      const shouldSuppress = index > Number(currentFragmentIndex) && !fragment.classList.contains('visible');
	      fragment.classList.toggle('syncdeck-suppressed-future', shouldSuppress);
	    });
	  }

	  function clearSuppressedFutureFragments(scope) {
	    const root = document;
	    root.querySelectorAll('.syncdeck-suppressed-future').forEach((fragment) => {
	      fragment.classList.remove('syncdeck-suppressed-future');
	    });
	  }

	  function hasForwardFragmentStep(deck) {
	    const currentSlide = deck.getCurrentSlide?.();
	    if (!currentSlide) return false;
	    return !!currentSlide.querySelector('.fragment:not(.visible)');
	  }

	  function hasBackwardFragmentStep(deck) {
	    const current = normalizeIndices(deck.getIndices());
	    return current.f > -1;
	  }

	  function exactTopSlideBoundary(ctx) {
	    const exactBoundary = ctx.state.exactStudentMaxIndices
	      ? normalizeIndices(ctx.state.exactStudentMaxIndices)
	      : null;
	    if (!exactBoundary) return null;
	    return exactBoundary.v === 0 ? exactBoundary : null;
	  }

	  function canAdvanceRightWithinHF(ctx, nav) {
	    if (isStudentReleasedFlatSlide(ctx, nav.current)) return false;
	    if (!hasForwardFragmentStep(ctx.deck)) return false;
	    if (nav.current.v !== 0) return false;

	    const exactBoundary = exactTopSlideBoundary(ctx);
	    if (!exactBoundary) return true;
	    if (nav.current.h !== exactBoundary.h) return true;

	    return nav.current.f < exactBoundary.f;
	  }

	  function canRewindLeftWithinHF(ctx, nav) {
	    if (isStudentReleasedFlatSlide(ctx, nav.current)) return false;
	    if (!hasBackwardFragmentStep(ctx.deck)) return false;
	    if (!nav.canGoBack) return false;
	    return nav.current.v === 0;
	  }

	  function moveVertical(ctx, direction) {
	    const current = normalizeIndices(ctx.deck.getIndices());
	    const routes = getDirectionalRoutes(ctx.deck);
	    const canMoveVertically = direction === 'up' ? routes.hasUp : routes.hasDown;

	    debugLog(() => ['verticalMethod:start', {
	      methodName: direction,
	      role: ctx.state.role,
	      current,
	      routes,
	      canMoveVertically,
	      activeElement: describeElement(document.activeElement),
	    }]);
	    if (ctx.state.role === 'student') {
	      const nav = buildNavigationStatus(ctx);
	      if (!(direction === 'up' ? nav.canGoUp : nav.canGoDown)) {
	        debugLog(() => ['verticalMethod:block', { methodName: direction, nav }]);
	        return undefined;
	      }
	    }

	    if (!canMoveVertically) {
	      debugLog(() => ['verticalMethod:noRoute', { methodName: direction, current, routes }]);
	      return undefined;
	    }

	    if (direction === 'down' && current.v === 0) {
	      rememberTopSlideFragment(ctx, current);
	      suppressFutureFragmentsOnSlide(ctx.deck.getCurrentSlide?.(), current.f);
	    }

	    const targetV = direction === 'up' ? current.v - 1 : current.v + 1;
	    const targetF = targetV === 0
	      ? resolveTopSlideReturnFragment(ctx, current.h)
	      : (ctx.state.role === 'student'
	        ? revealAllFragmentsIndexForSlide({ h: current.h, v: targetV, f: -1 })
	        : -1);

	    if (targetV === 0) {
	      clearSuppressedFutureFragments();
	    }

	    debugLog(() => ['verticalMethod:slide', {
	      methodName: direction,
	      from: current,
	      to: { h: current.h, v: targetV, f: targetF },
	    }]);
	    return ctx.deck.slide?.(current.h, targetV, targetF);
	  }

	  function moveHorizontal(ctx, direction) {
	    const current = normalizeIndices(ctx.deck.getIndices());
	    const routes = getDirectionalRoutes(ctx.deck);
	    const hasHorizontalRoute = direction === 'left' ? routes.hasLeft : routes.hasRight;
	    const hasFragmentStep = direction === 'left'
	      ? hasBackwardFragmentStep(ctx.deck)
	      : hasForwardFragmentStep(ctx.deck);

	    debugLog(() => ['horizontalMethod:start', {
	      methodName: direction,
	      role: ctx.state.role,
	      current,
	      routes,
	      hasHorizontalRoute,
	      hasFragmentStep,
	      activeElement: describeElement(document.activeElement),
	    }]);

	    if (ctx.state.role === 'student') {
	      const nav = buildNavigationStatus(ctx);
	      if (direction === 'left') {
	        if (canRewindLeftWithinHF(ctx, nav)) {
	          const target = { h: current.h, v: current.v, f: current.f - 1 };
	          debugLog(() => ['horizontalMethod:studentPrevFragment', { from: current, to: target, nav }]);
	          return ctx.deck.slide?.(target.h, target.v, target.f);
	        }
	        if (nav.canGoLeft && hasHorizontalRoute) {
	          const target = normalizeStudentVisibleIndices(ctx, { h: current.h - 1, v: 0, f: -1 });
	          debugLog(() => ['horizontalMethod:studentSlideHorizontal', { from: current, to: target, nav }]);
	          return ctx.deck.slide?.(target.h, target.v, target.f);
	        }
	        debugLog(() => ['horizontalMethod:studentBlocked', { methodName: direction, nav, current }]);
	        return undefined;
	      }

	      if (canAdvanceRightWithinHF(ctx, nav)) {
	        const target = { h: current.h, v: current.v, f: current.f + 1 };
	        debugLog(() => ['horizontalMethod:studentNextFragment', { from: current, to: target, nav }]);
	        return ctx.deck.slide?.(target.h, target.v, target.f);
	      }
	      if (nav.canGoRight && hasHorizontalRoute) {
	        const target = normalizeStudentVisibleIndices(ctx, { h: current.h + 1, v: 0, f: -1 });
	        debugLog(() => ['horizontalMethod:studentSlideHorizontal', { from: current, to: target, nav }]);
	        return ctx.deck.slide?.(target.h, target.v, target.f);
	      }
	      debugLog(() => ['horizontalMethod:studentBlocked', { methodName: direction, nav, current }]);
	      return undefined;
	    }

	    if (direction === 'left' && hasFragmentStep) {
	      const target = { h: current.h, v: current.v, f: current.f - 1 };
	      debugLog(() => ['horizontalMethod:prevFragment', { from: current, to: target }]);
	      return ctx.deck.slide?.(target.h, target.v, target.f);
	    }

	    if (direction === 'right' && hasFragmentStep) {
	      const target = { h: current.h, v: current.v, f: current.f + 1 };
	      debugLog(() => ['horizontalMethod:nextFragment', { from: current, to: target }]);
	      return ctx.deck.slide?.(target.h, target.v, target.f);
	    }

	    if (hasHorizontalRoute) {
	      const target = { h: direction === 'left' ? current.h - 1 : current.h + 1, v: 0, f: -1 };
	      debugLog(() => ['horizontalMethod:slideHorizontal', { from: current, to: target }]);
	      return ctx.deck.slide?.(target.h, target.v, target.f);
	    }

	    debugLog(() => ['horizontalMethod:blocked', { methodName: direction, current, routes }]);
	    return undefined;
	  }

	  function isPastForwardBoundary(ctx, indices) {
	    const current = normalizeIndices(indices);
	    const boundary = getStudentBoundary(ctx);
	    if (!boundary) return false;
	    if (current.h > boundary.h) return true;
	    if (current.h < boundary.h) return false;
	    if (current.v > 0) return false;

	    const exactBoundary = exactTopSlideBoundary(ctx);
	    if (exactBoundary && current.v === 0 && current.f > exactBoundary.f) {
	      return true;
	    }

	    return false;
	  }

	  function isPastRequestedBoundary(indices, requestedBoundary) {
	    const current = normalizeIndices(indices);
	    const requested = normalizeIndices(requestedBoundary);

	    if (current.h > requested.h) return true;
	    if (current.h < requested.h) return false;
	    if (current.v > 0) return false;

	    return requested.v === 0 && current.v === 0 && current.f > requested.f;
	  }

	  function buildReleasedRegion(ctx) {
	    // releaseStartH/releaseEndH stay null until a boundary is captured or
	    // explicitly applied. Only emit a released region when the iframe is
	    // actively tracking a student boundary (student follow mode or an explicit
	    // boundary).
	    const hasActiveReleasedRegion = ctx.state.role === 'student' || ctx.state.hasExplicitBoundary;
	    if (!hasActiveReleasedRegion) {
	      return null;
	    }

	    if (!Number.isFinite(ctx.state.releaseStartH) || !Number.isFinite(ctx.state.releaseEndH)) {
	      return null;
	    }

	    return {
	      startH: ctx.state.releaseStartH,
	      endH: ctx.state.releaseEndH,
	    };
	  }

	  function buildNavigationStatus(ctx) {
	    const current = normalizeIndices(ctx.deck.getIndices());
	    const roleCaps = getRoleCapabilities(ctx);
	    const studentBoundary = getStudentBoundary(ctx);
	    const exactStudentBoundary = exactTopSlideBoundary(ctx);
	    const routes = getDirectionalRoutes(ctx.deck);

	    let minIndices = null;
	    let maxIndices = null;

	    // For students, the boundary acts as a hard max. If back nav is disabled,
	    // that same boundary also acts as an effective min (cannot move away from it).
	    if (ctx.state.role === 'student' && studentBoundary) {
	      if (!roleCaps.canNavigateForward || ctx.state.hasExplicitBoundary) {
	        maxIndices = studentBoundary;
	      }
	      if (!roleCaps.canNavigateBack) {
	        minIndices = studentBoundary;
	      }
	    }

	    const inFollowInstructorMode = !ctx.state.hasExplicitBoundary;
	    const allowBackward = roleCaps.canNavigateBack;
	    const canAdvanceToExactBoundary = !!(
	      exactStudentBoundary
	      && current.h === exactStudentBoundary.h
	      && current.v === 0
	      && current.f < exactStudentBoundary.f
	    );
	    const canMoveForwardWithinReleasedRegion = !!(
	      studentBoundary
	      && current.h < studentBoundary.h
	    );
	    const canProgressForwardHF = ctx.state.role === 'student'
	      ? (
	        canAdvanceToExactBoundary
	        || canMoveForwardWithinReleasedRegion
	      )
	      : false;
	    const allowForwardTraversal = ctx.state.role === 'student'
	      ? (
	        ctx.state.hasExplicitBoundary
	        || roleCaps.canNavigateForward
	        || canAdvanceToExactBoundary
	        || canMoveForwardWithinReleasedRegion
	      )
	      : roleCaps.canNavigateForward;
	    const hasBackwardFragment = hasBackwardFragmentStep(ctx.deck);
	    const hasForwardFragment = hasForwardFragmentStep(ctx.deck);

	    // Treat back as generic previous progression. Forward is split:
	    // `canGoForward` is semantic h.f progress toward the released instructor
	    // position, while `canGoDown` remains the local vertical-stack signal.
	    let canGoBack = allowBackward && (routes.hasLeft || routes.hasUp || hasBackwardFragment);
	    let canGoForward = ctx.state.role === 'student'
	      ? canProgressForwardHF
	      : (allowForwardTraversal && (routes.hasRight || routes.hasDown || hasForwardFragment));
	    let canGoLeft = allowBackward && routes.hasLeft;
	    let canGoRight = allowForwardTraversal && routes.hasRight;
	    let canGoUp = allowBackward && routes.hasUp;
	    let canGoDown = ctx.state.role === 'student'
	      ? routes.hasDown
	      : (allowForwardTraversal && routes.hasDown);

	    if (ctx.state.role === 'student' && studentBoundary) {
	      const boundaryH = studentBoundary.h;

	      if (minIndices) {
	        if (current.h < boundaryH) {
	          canGoBack = false;
	          canGoLeft = false;
	          canGoUp = false;
	        } else if (current.h === boundaryH) {
	          canGoBack = canGoBack && (routes.hasUp || hasBackwardFragment);
	          canGoLeft = false;
	          canGoUp = canGoUp && routes.hasUp;
	        }
	      }

	      if (maxIndices) {
	        if (current.h > boundaryH) {
	          canGoForward = false;
	          canGoRight = false;
	          canGoDown = false;
	        } else if (current.h === boundaryH) {
	          canGoForward = false;
	          canGoRight = false;
	          canGoDown = routes.hasDown;

	          if (current.v === 0) {
	            const canAdvanceTopFragments = hasForwardFragment
	              && (!exactStudentBoundary || current.f < exactStudentBoundary.f);
	            canGoForward = canAdvanceTopFragments;
	          }
	        }
	      }

	      if (inFollowInstructorMode && maxIndices && current.h >= boundaryH && !exactStudentBoundary) {
	        canGoRight = false;
	        if (current.h > boundaryH) {
	          canGoForward = false;
	          canGoDown = false;
	        }
	      }

	      if (exactStudentBoundary && current.h === exactStudentBoundary.h && current.v === 0) {
	        if (current.f >= exactStudentBoundary.f) {
	          canGoForward = false;
	        }
	      }
	    }

	    return {
	      current,
	      minIndices,
	      maxIndices,
	      canGoBack,
	      canGoForward,
	      canGoLeft,
	      canGoRight,
	      canGoUp,
	      canGoDown,
	    };
	  }

	  function updateNavigationControls(ctx) {
	    ensureNavLockStyles();
	    updateFragmentBoundaryState(ctx);

	    const nav = buildNavigationStatus(ctx);
	    const isUnrestricted = ctx.state.role === 'instructor' || ctx.state.role === 'standalone';
	    debugLog(() => ['updateNavigationControls', {
	      role: ctx.state.role,
	      current: nav.current,
	      canGoLeft: nav.canGoLeft,
	      canGoRight: nav.canGoRight,
	      canGoUp: nav.canGoUp,
	      canGoDown: nav.canGoDown,
	      canGoBack: nav.canGoBack,
	      canGoForward: nav.canGoForward,
	      isUnrestricted,
	    }]);

	    const applyArrowLocks = () => {
	      const controls = document.querySelector('.reveal .controls');
	      if (!controls) return;

	      const isStudent = ctx.state.role === 'student';
	      const allowRightShortcut = nav.canGoRight || (isStudent
	        ? canAdvanceRightWithinHF(ctx, nav)
	        : (nav.canGoForward && hasForwardFragmentStep(ctx.deck)));
	      const allowLeftShortcut = nav.canGoLeft || (isStudent
	        ? canRewindLeftWithinHF(ctx, nav)
	        : (nav.canGoBack && hasBackwardFragmentStep(ctx.deck)));
	      const blockForward = isStudent && !allowRightShortcut;
	      const blockBack = isStudent && !allowLeftShortcut;
	      const blockUp = isStudent && !nav.canGoUp;
	      const blockDown = isStudent && !nav.canGoDown;
	      const showRight = allowRightShortcut;
	      const showLeft = allowLeftShortcut;
	      const showUp = nav.canGoUp;
	      const showDown = nav.canGoDown;

	      const rightButton = controls.querySelector('.navigate-right');
	      const leftButton = controls.querySelector('.navigate-left');
	      const upButton = controls.querySelector('.navigate-up');
	      const downButton = controls.querySelector('.navigate-down');

	      if (rightButton) {
	        rightButton.setAttribute('aria-disabled', blockForward ? 'true' : 'false');
	        rightButton.setAttribute('data-syncdeck-blocked', blockForward ? 'true' : 'false');
	        rightButton.setAttribute('data-syncdeck-visible', showRight ? 'true' : 'false');
	        rightButton.style.pointerEvents = blockForward || !showRight ? 'none' : '';
	        rightButton.style.opacity = blockForward ? '0.18' : '';
	        rightButton.classList.toggle('disabled', blockForward);
	        rightButton.classList.toggle('enabled', !blockForward);
	        if (blockForward) {
	          rightButton.classList.remove('highlight');
	          rightButton.classList.remove('fragmented');
	        }
	      }

	      if (leftButton) {
	        leftButton.setAttribute('aria-disabled', blockBack ? 'true' : 'false');
	        leftButton.setAttribute('data-syncdeck-blocked', blockBack ? 'true' : 'false');
	        leftButton.setAttribute('data-syncdeck-visible', showLeft ? 'true' : 'false');
	        leftButton.style.pointerEvents = blockBack || !showLeft ? 'none' : '';
	        leftButton.style.opacity = blockBack ? '0.18' : '';
	        leftButton.classList.toggle('disabled', blockBack);
	        leftButton.classList.toggle('enabled', !blockBack);
	        if (blockBack) {
	          leftButton.classList.remove('highlight');
	          leftButton.classList.remove('fragmented');
	        }
	      }

	      if (upButton) {
	        upButton.setAttribute('aria-disabled', blockUp ? 'true' : 'false');
	        upButton.setAttribute('data-syncdeck-blocked', blockUp ? 'true' : 'false');
	        upButton.setAttribute('data-syncdeck-visible', showUp ? 'true' : 'false');
	        upButton.style.pointerEvents = blockUp || !showUp ? 'none' : '';
	        upButton.style.opacity = blockUp ? '0.18' : '';
	        upButton.classList.toggle('disabled', blockUp);
	        upButton.classList.toggle('enabled', !blockUp);
	        if (blockUp) {
	          upButton.classList.remove('highlight');
	          upButton.classList.remove('fragmented');
	        }
	      }

	      if (downButton) {
	        downButton.setAttribute('aria-disabled', blockDown ? 'true' : 'false');
	        downButton.setAttribute('data-syncdeck-blocked', blockDown ? 'true' : 'false');
	        downButton.setAttribute('data-syncdeck-visible', showDown ? 'true' : 'false');
	        downButton.style.pointerEvents = blockDown || !showDown ? 'none' : '';
	        downButton.style.opacity = blockDown ? '0.18' : '';
	        downButton.classList.toggle('disabled', blockDown);
	        downButton.classList.toggle('enabled', !blockDown);
	        if (blockDown) {
	          downButton.classList.remove('highlight');
	          downButton.classList.remove('fragmented');
	        }
	      }
	    };

	    // For instructors and standalone mode, enable all navigation.
	    if (isUnrestricted) {
	      ctx.deck.configure({
	        // Keep Reveal's built-in keyboard shortcuts for unrestricted roles.
	        // Arrow keys are still intercepted by the runtime in capture phase.
	        keyboard: true,
	        touch: true,
	      });
	      applyArrowLocks();
	      requestAnimationFrame(applyArrowLocks);
	      return;
	    }

	    // For students, enable navigation methods only for allowed directions.
	    ctx.deck.configure({
	      // Directional keys are owned by the runtime's capture-phase interceptors,
	      // not Reveal's built-in keyboard map.
	      keyboard: false,

	      // Enable touch if any horizontal or vertical navigation is permitted.
	      touch: nav.canGoBack || nav.canGoForward || nav.canGoUp || nav.canGoDown,

	      // Disable built-in grid overview for students to prevent viewing all slides
	      // at once (bypasses boundary controls). Students use custom storyboard instead.
	      overview: false,
	    });

	    applyArrowLocks();
	    requestAnimationFrame(applyArrowLocks);
	  }

	  function scheduleStandaloneControlRefresh(ctx, delayMs) {
	    if (ctx.state.standaloneControlRefreshTimer) {
	      clearTimeout(ctx.state.standaloneControlRefreshTimer);
	      ctx.state.standaloneControlRefreshTimer = null;
	    }

	    if (ctx.state.role !== 'standalone') return;

	    ctx.state.standaloneControlRefreshTimer = window.setTimeout(() => {
	      ctx.state.standaloneControlRefreshTimer = null;
	      if (ctx.state.role !== 'standalone') return;
	      updateNavigationControls(ctx);
	    }, Number.isFinite(Number(delayMs)) ? Number(delayMs) : 1000);
	  }

	  function buildSyncStatusPayload(ctx, reason) {
	    return {
	      reason: reason || 'status',
	      role: ctx.state.role,
	      capabilities: getRoleCapabilities(ctx),
	      studentBoundary: getStudentBoundary(ctx),
	      releasedRegion: buildReleasedRegion(ctx),
	      navigation: buildNavigationStatus(ctx),
	      // True when this iframe set the boundary locally (via the storyboard
	      // boundary button) rather than receiving it from the host. Lets the
	      // storyboard skip forward-navigation restrictions for the acting instructor.
	      boundaryIsLocal: !!ctx.state.boundaryIsLocal,
	      ...currentDeckState(ctx.deck),
	    };
	  }

	  function emitLocalStatusEvent(ctx, reason) {
	    window.dispatchEvent(new CustomEvent('reveal-iframesync-status', {
	      detail: buildSyncStatusPayload(ctx, reason || 'localUpdate'),
	    }));
	  }

	  function announceReady(ctx, reason) {
	    const status = buildSyncStatusPayload(ctx, reason || 'init');
	    safePostToParent(ctx, 'ready', status);
	    emitMetadata(ctx);
	    emitLocalStatusEvent(ctx, reason || 'init');
	  }

	  function wireMetadataObserver(ctx) {
	    const publishMetadata = () => emitMetadata(ctx);
	    if (typeof MutationObserver !== 'function') {
	      window.addEventListener('load', publishMetadata);
	      ctx.cleanup.push(() => window.removeEventListener('load', publishMetadata));
	      return;
	    }

	    let titleObserver = null;

	    function disconnectTitleObserver() {
	      if (!titleObserver) return;
	      titleObserver.disconnect();
	      titleObserver = null;
	    }

	    function observeTitleElement() {
	      disconnectTitleObserver();

	      const titleEl = document.querySelector('head > title');
	      if (!titleEl) return;

	      titleObserver = new MutationObserver(() => {
	        publishMetadata();
	      });

	      titleObserver.observe(titleEl, {
	        childList: true,
	        characterData: true,
	        subtree: true,
	      });
	    }

	    if (document.head) {
	      const headObserver = new MutationObserver((mutations) => {
	        const titleChanged = mutations.some((mutation) => {
	          if (mutation.type !== 'childList') return false;

	          return [...mutation.addedNodes, ...mutation.removedNodes].some((node) => (
	            node.nodeType === Node.ELEMENT_NODE
	            && node.nodeName === 'TITLE'
	          ));
	        });

	        if (!titleChanged) return;

	        observeTitleElement();
	        publishMetadata();
	      });

	      headObserver.observe(document.head, {
	        childList: true,
	      });
	      observeTitleElement();
	      ctx.cleanup.push(() => {
	        headObserver.disconnect();
	        disconnectTitleObserver();
	      });
	    }

	    window.addEventListener('load', publishMetadata);
	    ctx.cleanup.push(() => window.removeEventListener('load', publishMetadata));
	  }

	  function ensurePauseOverlay(ctx) {
	    if (ctx.state.pauseOverlayEl) return ctx.state.pauseOverlayEl;

	    const overlay = document.createElement('div');
	    overlay.setAttribute('data-reveal-sync-pause-overlay', 'true');
	    overlay.setAttribute('aria-hidden', 'true');
	    overlay.style.cssText = [
	      'position:fixed',
	      'inset:0',
	      'z-index:2147483647',
	      'display:none',
	      'align-items:center',
	      'justify-content:center',
	      'background:rgba(0,0,0,0.92)',
	      'backdrop-filter:blur(1px)',
	      'color:#ffffff',
	      'font-family:ui-sans-serif,system-ui,-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif',
	      'font-size:22px',
	      'letter-spacing:0.02em',
	      'pointer-events:auto',
	      'user-select:none',
	      'cursor:not-allowed',
	    ].join(';');

	    document.body.appendChild(overlay);
	    ctx.state.pauseOverlayEl = overlay;
	    return overlay;
	  }

	  function ensureNativePauseSuppressionStyles() {
	    if (document.getElementById('syncdeck-native-pause-suppression')) return;

	    const style = document.createElement('style');
	    style.id = 'syncdeck-native-pause-suppression';
	    style.textContent = [
	      'body[data-syncdeck-hide-native-pause="true"] .pause-overlay,',
	      'body[data-syncdeck-hide-native-pause="true"] .pause-help,',
	      'body[data-syncdeck-hide-native-pause="true"] .resume-button,',
	      'body[data-syncdeck-hide-native-pause="true"] .pause-screen,',
	      'body[data-syncdeck-hide-native-pause="true"] [aria-label="Resume presentation"],',
	      'body[data-syncdeck-hide-native-pause="true"] button[title="Resume presentation"] {',
	      '  display: none !important;',
	      '  visibility: hidden !important;',
	      '  opacity: 0 !important;',
	      '}',
	    ].join('\n');
	    document.head.appendChild(style);
	  }

	  function syncNativePauseUiSuppression(ctx) {
	    ensureNativePauseSuppressionStyles();
	    const shouldHideNativePauseUi = ctx.state.role === 'student';
	    document.body?.setAttribute('data-syncdeck-hide-native-pause', shouldHideNativePauseUi ? 'true' : 'false');
	  }

	  function createPauseInputBlocker(ctx) {
	    return (event) => {
	      if (!ctx.state.pauseLockedByHost) return;
	      if (ctx.state.role !== 'student') return;
	      event.preventDefault();
	      event.stopPropagation();
	      if (typeof event.stopImmediatePropagation === 'function') {
	        event.stopImmediatePropagation();
	      }
	    };
	  }

	  function stopGestureEvent(event) {
	    event.preventDefault();
	    event.stopPropagation();
	    if (typeof event.stopImmediatePropagation === 'function') {
	      event.stopImmediatePropagation();
	    }
	  }

	  function createTouchGestureBlocker(ctx) {
	    const SWIPE_THRESHOLD_PX = 12;

	    return {
	      onTouchStart(event) {
	        if (ctx.state.role !== 'student') return;
	        if (ctx.state.pauseLockedByHost) return;
	        if (event.touches.length !== 1) {
	          ctx.state.touchGesture = null;
	          return;
	        }
	        const touch = event.touches[0];
	        ctx.state.touchGesture = {
	          id: touch.identifier,
	          startX: touch.clientX,
	          startY: touch.clientY,
	          handled: false,
	        };
	      },

	      onTouchMove(event) {
	        const gesture = ctx.state.touchGesture;
	        if (!gesture || gesture.handled) return;
	        if (ctx.state.role !== 'student' || ctx.state.pauseLockedByHost) return;

	        const touch = Array.from(event.touches).find((entry) => entry.identifier === gesture.id);
	        if (!touch) return;

	        const deltaX = touch.clientX - gesture.startX;
	        const deltaY = touch.clientY - gesture.startY;
	        if (Math.abs(deltaX) < SWIPE_THRESHOLD_PX || Math.abs(deltaX) <= Math.abs(deltaY)) {
	          return;
	        }

	        const nav = buildNavigationStatus(ctx);
	        const isForwardSwipe = deltaX < 0;
	        const canUseHorizontalRoute = isForwardSwipe ? nav.canGoRight : nav.canGoLeft;
	        const canUseFragmentStep = isForwardSwipe
	          ? (nav.canGoForward && hasForwardFragmentStep(ctx.deck))
	          : (nav.canGoBack && hasBackwardFragmentStep(ctx.deck));

	        if (canUseHorizontalRoute) {
	          return;
	        }

	        stopGestureEvent(event);
	        gesture.handled = true;

	        if (!canUseFragmentStep) {
	          return;
	        }

	        if (isForwardSwipe) {
	          ctx.deck.next?.();
	        } else {
	          ctx.deck.prev?.();
	        }
	      },

	      onTouchEnd() {
	        ctx.state.touchGesture = null;
	      },
	    };
	  }

	  function applyPauseLockUi(ctx) {
	    syncNativePauseUiSuppression(ctx);
	    const shouldLock = ctx.state.role === 'student' && !!ctx.state.pauseLockedByHost;
	    const overlay = ensurePauseOverlay(ctx);
	    overlay.style.display = shouldLock ? 'flex' : 'none';
	    overlay.setAttribute('aria-hidden', shouldLock ? 'false' : 'true');

	    if (shouldLock) {
	      // Ensure Reveal's own pause state also mirrors lock state.
	      if (!ctx.deck.isPaused?.()) {
	        ctx.deck.togglePause?.(true);
	      }
	      // Keep storyboard hidden while hard-paused.
	      window.dispatchEvent(new CustomEvent('reveal-storyboard-set', { detail: { open: false } }));
	    }
	  }

	  function wrapNavigationMethods(ctx) {
	    const guardedMethods = [
	      ['prev', (nav) => nav.canGoBack],
	      ['next', (nav) => nav.canGoForward || nav.canGoDown],
	      ['left', (nav) => nav.canGoLeft],
	      ['right', (nav) => nav.canGoRight],
	      ['up', (nav) => nav.canGoUp],
	      ['down', (nav) => nav.canGoDown],
	    ];

	    guardedMethods.forEach(([methodName, predicate]) => {
	      const original = ctx.deck?.[methodName];
	      if (typeof original !== 'function') return;

	      ctx.deck[methodName] = function wrappedNavigationMethod(...args) {
	        if (!ctx.state.applyingRemote && (methodName === 'up' || methodName === 'down')) {
	          return moveVertical(ctx, methodName);
	        }

	        if (!ctx.state.applyingRemote && (methodName === 'left' || methodName === 'right')) {
	          return moveHorizontal(ctx, methodName);
	        }

	        if (!ctx.state.applyingRemote && ctx.state.role === 'student') {
	          const nav = buildNavigationStatus(ctx);
	          const canUseNext = methodName === 'next'
	            ? (
	              nav.canGoForward
	              || nav.canGoDown
	              || nav.canGoRight
	              || canAdvanceRightWithinHF(ctx, nav)
	            )
	            : predicate(nav);
	          if (!canUseNext) {
	            return undefined;
	          }
	          if (
	            methodName === 'prev'
	            && isStudentReleasedFlatSlide(ctx, nav.current)
	            && nav.canGoLeft
	            && !canRewindLeftWithinHF(ctx, nav)
	          ) {
	            return moveHorizontal(ctx, 'left');
	          }
	          if (
	            methodName === 'next'
	            && nav.canGoRight
	            && !nav.canGoDown
	            && !canAdvanceRightWithinHF(ctx, nav)
	          ) {
	            return moveHorizontal(ctx, 'right');
	          }
	          if (
	            methodName === 'next'
	            && nav.canGoDown
	            && nav.current.v === 0
	          ) {
	            const exactBoundary = exactTopSlideBoundary(ctx);
	            if (
	              exactBoundary
	              && nav.current.h === exactBoundary.h
	              && nav.current.f >= exactBoundary.f
	            ) {
	              if (typeof ctx.deck.down === 'function') {
	                return ctx.deck.down();
	              }
	              return ctx.deck.slide?.(nav.current.h, nav.current.v + 1, -1);
	            }
	          }
	        }
	        return original.apply(this, args);
	      };

	      ctx.cleanup.push(() => {
	        ctx.deck[methodName] = original;
	      });
	    });
	  }

	  function captureStudentBoundary(ctx, indices) {
	    const current = normalizeIndices(indices ?? ctx.deck.getIndices());
	    const boundary = normalizeBoundaryIndices(current);
	    ctx.state.studentMaxIndices = boundary;
	    // In follow-instructor mode with forward navigation disabled, the captured
	    // instructor position acts as an exact safety-net max. UI controls already
	    // suppress same-h down/fragment advance, but keeping the precise synced
	    // indices here lets enforceStudentNavigationBoundary snap back if touch or
	    // direct API calls move the student deeper within the current stack.
	    ctx.state.exactStudentMaxIndices = (!ctx.config.studentCanNavigateForward && current.v === 0)
	      ? current
	      : null;
	    ctx.state.lastAllowedStudentIndices = current;
	    ctx.state.releaseStartH = boundary.h;
	    ctx.state.releaseEndH = boundary.h;
	  }

	  function shouldEnforceExactBoundaryLock(ctx) {
	    if (ctx.state.role !== 'student') return false;
	    return ctx.state.hasExplicitBoundary || !ctx.config.studentCanNavigateForward;
	  }

	  function syncExactBoundaryFragmentLock(ctx) {
	    if (ctx.state.role !== 'student') return false;
	    if (!ctx.state.studentMaxIndices) return false;

	    if (!shouldEnforceExactBoundaryLock(ctx)) {
	      const hadExactBoundary = !!ctx.state.exactStudentMaxIndices;
	      ctx.state.exactStudentMaxIndices = null;
	      return hadExactBoundary;
	    }

	    const boundary = normalizeBoundaryIndices(ctx.state.studentMaxIndices);
	    const current = normalizeIndices(ctx.deck.getIndices());
	    if (current.h !== boundary.h || current.v !== 0) return false;

	    const nextExactBoundary = current;
	    const previousExactBoundary = ctx.state.exactStudentMaxIndices
	      ? normalizeIndices(ctx.state.exactStudentMaxIndices)
	      : null;

	    if (previousExactBoundary && compareIndices(previousExactBoundary, nextExactBoundary) === 0) {
	      return false;
	    }

	    ctx.state.exactStudentMaxIndices = nextExactBoundary;
	    return true;
	  }

	  function syncExactBoundaryFromIndices(ctx, indices) {
	    if (ctx.state.role !== 'student') return false;
	    if (!ctx.state.studentMaxIndices) return false;

	    if (!shouldEnforceExactBoundaryLock(ctx)) {
	      const hadExactBoundary = !!ctx.state.exactStudentMaxIndices;
	      ctx.state.exactStudentMaxIndices = null;
	      return hadExactBoundary;
	    }

	    const boundary = normalizeBoundaryIndices(ctx.state.studentMaxIndices);
	    const nextExactBoundary = normalizeIndices(indices);
	    if (nextExactBoundary.h !== boundary.h || nextExactBoundary.v !== 0) return false;

	    const previousExactBoundary = ctx.state.exactStudentMaxIndices
	      ? normalizeIndices(ctx.state.exactStudentMaxIndices)
	      : null;

	    if (previousExactBoundary && compareIndices(previousExactBoundary, nextExactBoundary) === 0) {
	      return false;
	    }

	    ctx.state.exactStudentMaxIndices = nextExactBoundary;
	    return true;
	  }

	  function stateIndicesFromPayload(state) {
	    return normalizeIndices({
	      h: state?.indexh ?? state?.indices?.h ?? 0,
	      v: state?.indexv ?? state?.indices?.v ?? 0,
	      f: state?.indexf ?? state?.indices?.f ?? -1,
	    });
	  }

	  function applySyncedState(ctx, payload, options = {}) {
	    if (!payload?.state) return null;

	    // Strip `overview` before applying — Reveal's built-in grid overview
	    // should never be activated on the receiving end. Instead, route the
	    // overview flag to the custom bottom-of-screen storyboard strip.
	    const { overview, ...safeState } = payload.state;
	    const resolvedState = resolveStudentSyncedState(ctx, safeState, options);
	    ctx.deck.setState({
	      ...safeState,
	      indexh: resolvedState.applied.h,
	      indexv: resolvedState.applied.v,
	      indexf: resolvedState.applied.f,
	    });
	    if (overview !== undefined) {
	      window.dispatchEvent(new CustomEvent('reveal-storyboard-set', { detail: { open: !!overview } }));
	    }

	    return resolvedState;
	  }

	  function applyRelativeInstructorSync(ctx, direction) {
	    const baseIndices = normalizeIndices(ctx.state.lastSyncedInstructorIndices ?? ctx.deck.getIndices());
	    const nextIndices = direction === 'prev'
	      ? stepIndicesPrev(baseIndices)
	      : stepIndicesNext(baseIndices);

	    ctx.state.lastSyncedInstructorIndices = nextIndices;
	    return applySyncedState(ctx, {
	      state: {
	        indexh: nextIndices.h,
	        indexv: nextIndices.v,
	        indexf: nextIndices.f,
	      },
	    });
	  }

	  function resolveStudentSyncedState(ctx, state, options = {}) {
	    const incoming = stateIndicesFromPayload(state);

	    if (ctx.state.role !== 'student') {
	      return { applied: incoming, syncedBoundary: incoming };
	    }

	    const current = normalizeIndices(ctx.deck.getIndices());
	    const preserveLocalStackPosition = !options.forceExact
	      && current.h === incoming.h
	      && topLevelSlideHasVerticalChildren(incoming.h)
	      && (current.v > 0 || incoming.v > 0);
	    const applied = preserveLocalStackPosition
	      ? { h: incoming.h, v: current.v, f: current.f }
	      : incoming;
	    if (incoming.v === 0) {
	      rememberTopSlideFragment(ctx, incoming);
	    }
	    if (applied.v === 0) {
	      clearSuppressedFutureFragments();
	    }

	    const normalizedApplied = normalizeStudentVisibleIndices(ctx, applied);

	    return {
	      applied: normalizedApplied,
	      syncedBoundary: incoming,
	    };
	  }

	  /** Default boundary for a student before the instructor has progressed. */
	  function titleSlideBoundary() {
	    return { h: 0, v: 0, f: -1 };
	  }

	  function setStudentBoundary(ctx, indices, options = {}) {
	    if (!indices) return false;

	    const requestedBoundary = normalizeIndices(indices);
	    const nextBoundary = normalizeBoundaryIndices(requestedBoundary);
	    const current = normalizeIndices(ctx.deck.getIndices());
	    ctx.state.studentMaxIndices = nextBoundary;
	    ctx.state.hasExplicitBoundary = true;
	    const releaseStartH = Number.isFinite(Number(options.releaseStartH))
	      ? Number(options.releaseStartH)
	      : normalizeIndices(ctx.deck.getIndices()).h;
	    ctx.state.releaseStartH = Math.min(releaseStartH, nextBoundary.h);
	    ctx.state.releaseEndH = Math.max(releaseStartH, nextBoundary.h);

	    // Track whether this boundary originated locally (storyboard button) so the
	    // storyboard can skip forward-restriction for the acting instructor.
	    ctx.state.boundaryIsLocal = !!options.localBoundary;

	    // Compare against the full requested position here rather than the
	    // canonicalized horizontal boundary. This is the one place where a
	    // same-h pullback should count as "past" so the student can be snapped
	    // back to the instructor's exact current location (including the canonical
	    // root position { h, v: 0, f: -1 } when the instructor is at the top of a
	    // stack / fragment sequence). Normal boundary storage and steady-state
	    // navigation enforcement remain horizontal-only via nextBoundary.
	    const isPastBoundary = isPastRequestedBoundary(current, requestedBoundary);
	    const shouldHoldTopSlideExactly = !options.localBoundary
	      && ctx.state.role === 'student'
	      && requestedBoundary.v === 0;
	    const shouldExactLock = !options.localBoundary
	      && ctx.state.role === 'student'
	      && (isPastBoundary || shouldHoldTopSlideExactly);
	    ctx.state.exactStudentMaxIndices = shouldExactLock && requestedBoundary.v === 0
	      ? requestedBoundary
	      : null;
	    const snapTarget = shouldExactLock ? requestedBoundary : nextBoundary;
	    let lastAllowedTarget = normalizeStudentVisibleIndices(ctx, current);

	    // Notify the storyboard so it can display the boundary marker for all roles.
	    window.dispatchEvent(new CustomEvent('reveal-storyboard-boundary-update', {
	      detail: { indices: nextBoundary },
	    }));

	    if (ctx.state.role === 'student') {
	      // A boundary grant changes the released region but should not pull a
	      // student forward on its own. Only snap when the student is already past
	      // the new boundary; later synced instructor movement can still pull them.
	      if (isPastBoundary) {
	        const normalizedSnapTarget = normalizeStudentVisibleIndices(ctx, snapTarget);
	        ctx.deck.slide(normalizedSnapTarget.h, normalizedSnapTarget.v, normalizedSnapTarget.f);
	        lastAllowedTarget = normalizedSnapTarget;
	      }
	    }

	    // Reset the allowed-position cache for each explicit boundary session so a
	    // later snap-back cannot reuse a stale v/f location from an older boundary
	    // on the same horizontal slide.
	    ctx.state.lastAllowedStudentIndices = normalizeStudentVisibleIndices(ctx, lastAllowedTarget);

	    // Update navigation controls to reflect new boundary.
	    updateNavigationControls(ctx);

	    safePostToParent(ctx, 'studentBoundaryChanged', {
	      reason: options.reason || 'setStudentBoundary',
	      studentBoundary: getStudentBoundary(ctx),
	    });
	    emitLocalStatusEvent(ctx, options.reason || 'setStudentBoundary');

	    return true;
	  }

	  function clearStudentBoundary(ctx, reason) {
	    ctx.state.studentMaxIndices = null;
	    ctx.state.hasExplicitBoundary = false;
	    ctx.state.boundaryIsLocal = false;
	    ctx.state.exactStudentMaxIndices = null;
	    ctx.state.lastAllowedStudentIndices = null;
	    ctx.state.releaseStartH = null;
	    ctx.state.releaseEndH = null;
	    window.dispatchEvent(new CustomEvent('reveal-storyboard-boundary-update', {
	      detail: { indices: null },
	    }));

	    // Update navigation controls to reflect cleared boundary.
	    updateNavigationControls(ctx);

	    safePostToParent(ctx, 'studentBoundaryChanged', {
	      reason: reason || 'clearBoundary',
	      studentBoundary: null,
	    });
	    emitLocalStatusEvent(ctx, reason || 'clearBoundary');
	  }

	  function resetStudentFollowInstructorState(ctx) {
	    ctx.state.studentMaxIndices = null;
	    ctx.state.hasExplicitBoundary = false;
	    ctx.state.boundaryIsLocal = false;
	    ctx.state.exactStudentMaxIndices = null;
	    ctx.state.lastAllowedStudentIndices = null;
	    ctx.state.releaseStartH = null;
	    ctx.state.releaseEndH = null;
	    window.dispatchEvent(new CustomEvent('reveal-storyboard-boundary-update', {
	      detail: { indices: null },
	    }));
	  }

	  function enforceStudentNavigationBoundary(ctx) {
	    // This now acts as a safety net. The preventive control system (updateNavigationControls)
	    // should block navigation before it happens, but we keep this as a fallback for any
	    // edge cases where navigation might slip through (e.g., direct API calls, browser bugs).
	    if (ctx.state.applyingRemote) return;
	    if (ctx.state.role !== 'student') return;
	    if (!ctx.state.studentMaxIndices) return;

	    const current = normalizeStudentVisibleIndices(ctx, ctx.deck.getIndices());
	    const max = normalizeBoundaryIndices(ctx.state.studentMaxIndices);
	    const lastAllowed = ctx.state.lastAllowedStudentIndices
	      ? normalizeIndices(ctx.state.lastAllowedStudentIndices)
	      : null;
	    const exactMax = exactTopSlideBoundary(ctx);

	    const canGoBack = !!ctx.config.studentCanNavigateBack;
	    // An explicit boundary (allowStudentForwardTo / setStudentBoundary) always
	    // enforces the forward limit regardless of the studentCanNavigateForward
	    // config flag.  Config flags only govern "follow instructor" mode.
	    const canGoForward = ctx.state.hasExplicitBoundary
	      ? false
	      : !!ctx.config.studentCanNavigateForward;

	    let shouldReset = false;
	    if (!canGoForward && current.h > max.h) shouldReset = true;
	    if (!canGoBack && current.h < max.h) shouldReset = true;
	    if (!canGoBack && lastAllowed && compareIndices(current, lastAllowed) < 0) shouldReset = true;
	    if (!canGoForward && isPastForwardBoundary(ctx, current)) shouldReset = true;

	    if (!shouldReset) {
	      if (compareIndices(current, normalizeIndices(ctx.deck.getIndices())) !== 0) {
	        ctx.state.applyingRemote = true;
	        try {
	          ctx.deck.slide(current.h, current.v, current.f);
	        } finally {
	          queueMicrotask(() => {
	            ctx.state.applyingRemote = false;
	          });
	        }
	      }
	      ctx.state.lastAllowedStudentIndices = current;
	      return;
	    }

	    const target = (lastAllowed && lastAllowed.h === max.h)
	      ? lastAllowed
	      : (exactMax || max);

	    ctx.state.applyingRemote = true;
	    try {
	      ctx.deck.slide(target.h, target.v, target.f);
	    } finally {
	      queueMicrotask(() => {
	        ctx.state.applyingRemote = false;
	      });
	    }
	  }

	  function chalkboardApi() {
	    return window.RevealChalkboard || null;
	  }

	  function callChalkboard(ctx, method, args = []) {
	    const api = chalkboardApi();
	    if (!api) {
	      safePostToParent(ctx, 'warn', { message: 'RevealChalkboard not loaded' });
	      return false;
	    }
	    if (typeof api[method] !== 'function') {
	      safePostToParent(ctx, 'warn', { message: `RevealChalkboard.${method} not available` });
	      return false;
	    }
	    try {
	      api[method](...(Array.isArray(args) ? args : []));
	      return true;
	    } catch (error) {
	      safePostToParent(ctx, 'warn', { message: `RevealChalkboard.${method} failed`, error: String(error) });
	      return false;
	    }
	  }

	  function applyCommand(ctx, command) {
	    const deck = ctx.deck;
	    const payload = command.payload || {};
	    let shouldCaptureStudentBoundary = false;
	    let boundaryCaptureReason = 'captureStudentBoundary';
	    let boundaryCaptureTarget = null;

	    if (!deck) return;

	    ctx.state.applyingRemote = true;
	    try {
	      switch (command.name) {
	        case 'next':
	          if (ctx.state.role === 'student' && !ctx.state.hasExplicitBoundary && ctx.state.lastSyncedInstructorIndices) {
	            payload.__resolvedSyncBoundary = applyRelativeInstructorSync(ctx, 'next')?.syncedBoundary || null;
	            boundaryCaptureTarget = payload.__resolvedSyncBoundary;
	          } else {
	            deck.next();
	            boundaryCaptureTarget = normalizeIndices(ctx.deck.getIndices());
	            ctx.state.lastSyncedInstructorIndices = boundaryCaptureTarget;
	          }
	          shouldCaptureStudentBoundary = true;
	          break;
	        case 'prev':
	          if (ctx.state.role === 'student' && !ctx.state.hasExplicitBoundary && ctx.state.lastSyncedInstructorIndices) {
	            payload.__resolvedSyncBoundary = applyRelativeInstructorSync(ctx, 'prev')?.syncedBoundary || null;
	            boundaryCaptureTarget = payload.__resolvedSyncBoundary;
	          } else {
	            deck.prev();
	            boundaryCaptureTarget = normalizeIndices(ctx.deck.getIndices());
	            ctx.state.lastSyncedInstructorIndices = boundaryCaptureTarget;
	          }
	          shouldCaptureStudentBoundary = true;
	          break;
	        case 'slide':
	          if (ctx.state.role === 'student') {
	            payload.__resolvedSyncBoundary = applySyncedState(ctx, {
	              state: {
	                indexh: payload.h ?? 0,
	                indexv: payload.v ?? 0,
	                indexf: payload.f,
	              },
	            })?.syncedBoundary || null;
	            boundaryCaptureTarget = payload.__resolvedSyncBoundary;
	          } else {
	            deck.slide(payload.h ?? 0, payload.v ?? 0, payload.f);
	            boundaryCaptureTarget = normalizeIndices({ h: payload.h ?? 0, v: payload.v ?? 0, f: payload.f });
	          }
	          shouldCaptureStudentBoundary = true;
	          ctx.state.lastSyncedInstructorIndices = boundaryCaptureTarget;
	          break;
	        case 'setState':
	          payload.__resolvedSyncBoundary = applySyncedState(ctx, payload)?.syncedBoundary || null;
	          shouldCaptureStudentBoundary = true;
	          boundaryCaptureTarget = payload.__resolvedSyncBoundary;
	          ctx.state.lastSyncedInstructorIndices = boundaryCaptureTarget;
	          break;
	        case 'syncInstructorPosition':
	          // Records the instructor's position for a student without moving the
	          // deck: the follow-mode boundary, exact fragment lock and remembered top
	          // slide fragment follow the instructor while the student stays where
	          // they navigated. Hosts send it in place of setState to a student who
	          // has stepped back from the instructor.
	          if (ctx.state.role === 'student') {
	            const instructorIndices = stateIndicesFromPayload(payload.state || payload);
	            rememberTopSlideFragment(ctx, instructorIndices);
	            payload.__resolvedSyncBoundary = instructorIndices;
	            shouldCaptureStudentBoundary = true;
	            boundaryCaptureReason = 'syncInstructorPosition';
	            boundaryCaptureTarget = instructorIndices;
	            ctx.state.lastSyncedInstructorIndices = instructorIndices;
	          }
	          break;
	        case 'syncToInstructor':
	          if (ctx.state.role === 'student') {
	            resetStudentFollowInstructorState(ctx);
	          }
	          payload.__resolvedSyncBoundary = applySyncedState(ctx, payload, { forceExact: true })?.syncedBoundary || null;
	          shouldCaptureStudentBoundary = true;
	          boundaryCaptureReason = 'syncToInstructor';
	          boundaryCaptureTarget = payload.__resolvedSyncBoundary;
	          ctx.state.lastSyncedInstructorIndices = boundaryCaptureTarget;
	          break;

	        // overview commands → custom storyboard strip (not Reveal's built-in grid).
	        // The container site can send these directly from a button or toolbar.
	        case 'toggleOverview':
	          window.dispatchEvent(new CustomEvent('reveal-storyboard-toggle'));
	          break;

	        case 'showOverview':
	          window.dispatchEvent(new CustomEvent('reveal-storyboard-set', { detail: { open: true } }));
	          break;

	        case 'hideOverview':
	          window.dispatchEvent(new CustomEvent('reveal-storyboard-set', { detail: { open: false } }));
	          break;
	        case 'togglePause':
	          if (ctx.state.role === 'student') {
	            const requestedPause = (payload.override === undefined)
	              ? !deck.isPaused?.()
	              : !!payload.override;
	            ctx.state.pauseLockedByHost = requestedPause;
	            applyPauseLockUi(ctx);
	          }
	          deck.togglePause?.(payload.override);
	          break;
	        case 'pause':
	          if (ctx.state.role === 'student') {
	            ctx.state.pauseLockedByHost = true;
	            applyPauseLockUi(ctx);
	          }
	          if (!deck.isPaused?.()) deck.togglePause?.(true);
	          break;
	        case 'resume':
	          if (ctx.state.role === 'student') {
	            ctx.state.pauseLockedByHost = false;
	            applyPauseLockUi(ctx);
	          }
	          if (deck.isPaused?.()) deck.togglePause?.(false);
	          break;
	        case 'setRole':
	          applyRoleChange(ctx, payload.role, 'roleChanged');
	          break;
	        case 'allowStudentForwardTo': {
	          const target = payload.indices || payload;
	          setStudentBoundary(ctx, target, {
	            reason: 'allowStudentForwardTo',
	            releaseStartH: payload.releaseStartH,
	          });
	          break;
	        }
	        case 'setStudentBoundary': {
	          const target = payload.indices || payload;
	          setStudentBoundary(ctx, target, {
	            reason: 'setStudentBoundary',
	            releaseStartH: payload.releaseStartH,
	          });
	          break;
	        }
	        case 'clearBoundary':
	          clearStudentBoundary(ctx, 'clearBoundary');
	          break;
	        case 'chalkboardCall':
	          if (payload.method) {
	            callChalkboard(ctx, payload.method, payload.args || []);
	          }
	          break;
	        case 'toggleChalkboard':
	          callChalkboard(ctx, 'toggleChalkboard');
	          break;
	        case 'toggleNotesCanvas':
	          callChalkboard(ctx, 'toggleNotesCanvas');
	          break;
	        case 'clearChalkboard':
	          callChalkboard(ctx, 'clear');
	          break;
	        case 'resetChalkboard':
	          callChalkboard(ctx, 'reset');
	          break;
	        case 'chalkboardStroke': {
	          // Relay a single draw/erase event from the instructor onto student canvas.
	          const { mode: strokeMode, slide: strokeSlide, event: strokeEvent } = payload;
	          if (strokeMode != null && strokeSlide && strokeEvent) {
	            callChalkboard(ctx, 'replayStroke', [strokeMode, strokeSlide, strokeEvent]);
	          }
	          break;
	        }
	        case 'chalkboardState':
	          // Full state sync — replace storage and redraw current slide.
	          if (payload.storage) {
	            callChalkboard(ctx, 'loadState', [payload.storage]);
	          }
	          break;
	        case 'requestChalkboardState': {
	          // Host asks the active authoring iframe for a full state snapshot.
	          const cbApi = chalkboardApi();
	          if (cbApi) {
	            safePostToParent(ctx, 'chalkboardState', { storage: cbApi.getData() });
	          }
	          break;
	        }
	        case 'ping':
	          safePostToParent(ctx, 'pong', { ok: true });
	          break;
	        default:
	          safePostToParent(ctx, 'warn', { message: `Unknown command: ${command.name}` });
	      }

	      // Auto-advance boundary when instructor syncs a position — but only if no
	      // explicit boundary (allowStudentForwardTo / setStudentBoundary) is in
	      // effect.  An explicit grant should not be silently overwritten by a sync.
	      if (shouldCaptureStudentBoundary && ctx.state.role === 'student' && !ctx.state.hasExplicitBoundary) {
	        captureStudentBoundary(ctx, boundaryCaptureTarget || ctx.deck.getIndices());
	        updateNavigationControls(ctx);
	        emitLocalStatusEvent(ctx, boundaryCaptureReason);
	      }

	      const syncedBoundaryIndices = (
	        command.name === 'setState'
	        || command.name === 'syncToInstructor'
	        || command.name === 'slide'
	        || command.name === 'syncInstructorPosition'
	      )
	        ? payload.__resolvedSyncBoundary
	        : null;
	      // Only a command that moved the deck to the instructor's position may take
	      // the exact lock from the deck's current position. Other commands (boundary,
	      // chalkboard, pause, overview) leave it alone: a student who stepped back on
	      // the boundary slide would otherwise be locked at their own fragment.
	      const movedDeckToInstructor = command.name === 'next' || command.name === 'prev';
	      let exactBoundaryChanged = false;
	      if (syncedBoundaryIndices) {
	        exactBoundaryChanged = syncExactBoundaryFromIndices(ctx, syncedBoundaryIndices);
	      } else if (movedDeckToInstructor) {
	        exactBoundaryChanged = syncExactBoundaryFragmentLock(ctx);
	      }

	      if (ctx.state.role === 'student' && ctx.state.studentMaxIndices && exactBoundaryChanged) {
	        updateNavigationControls(ctx);
	        emitLocalStatusEvent(ctx, 'syncExactBoundaryFragmentLock');
	      }

	      // If a synced state explicitly carries paused=true/false, mirror lock state
	      // for students so local unpause cannot override a host pause.
	      if (command.name === 'setState' && ctx.state.role === 'student') {
	        const statePaused = payload?.state?.paused;
	        if (typeof statePaused === 'boolean') {
	          ctx.state.pauseLockedByHost = statePaused;
	          applyPauseLockUi(ctx);
	          if (!!ctx.deck.isPaused?.() !== statePaused) {
	            ctx.deck.togglePause?.(statePaused);
	          }
	        }
	      }
	    } finally {
	      queueMicrotask(() => {
	        ctx.state.applyingRemote = false;
	      });
	    }
	  }

	  function wireDeckEvents(ctx) {
	    const deck = ctx.deck;
	    const controls = document.querySelector('.reveal .controls');

	    const enforceStudentBounds = () => {
	      enforceStudentNavigationBoundary(ctx);
	      // Update controls after each navigation event to reflect current capabilities
	      // (e.g., when reaching the last slide, forward navigation should be disabled).
	      updateNavigationControls(ctx);
	    };

	    deck.on('slidechanged', enforceStudentBounds);
	    deck.on('fragmentshown', enforceStudentBounds);
	    deck.on('fragmenthidden', enforceStudentBounds);

	    const emitState = () => {
	      if (ctx.state.applyingRemote) return;
	      safePostToParent(ctx, 'state', buildSyncStatusPayload(ctx, 'stateChanged'));
	    };

	    const emitActivityRequest = () => {
	      emitActivityRequestForCurrentSlide(ctx);
	    };

	    const emitActivityPreload = () => {
	      const preloadPayload = buildFutureActivityPreloadPayload(ctx);
	      emitActivityPreloadRequest(ctx, preloadPayload);
	      emitActivityBundlePreloadRequest(ctx, preloadPayload);
	    };

	    const enforcePauseLock = () => {
	      if (ctx.state.applyingRemote) return;
	      if (ctx.state.role !== 'student') return;
	      if (!ctx.state.pauseLockedByHost) return;

	      // Student tried to unpause locally while host lock is active.
	      ctx.state.applyingRemote = true;
	      try {
	        if (!deck.isPaused?.()) {
	          deck.togglePause?.(true);
	        }
	        applyPauseLockUi(ctx);
	      } finally {
	        queueMicrotask(() => {
	          ctx.state.applyingRemote = false;
	        });
	      }
	    };

	    // When an authoring role changes slides, send a full chalkboard snapshot so
	    // the host can replace its delta buffer with a clean checkpoint.
	    // Using slidechanged only (not fragmentshown/hidden) — fragment moves
	    // don't change the active drawing layer, so there is nothing to flush.
	    const flushChalkboardState = () => {
	      if (ctx.state.applyingRemote) return;
	      if (!canBroadcastChalkboard(ctx)) return;
	      const cbApi = chalkboardApi();
	      if (cbApi) {
	        safePostToParent(ctx, 'chalkboardState', { storage: cbApi.getData() });
	      }
	    };

	    deck.on('slidechanged', emitState);
	    deck.on('slidechanged', emitActivityRequest);
	    deck.on('slidechanged', emitActivityPreload);
	    deck.on('slidechanged', flushChalkboardState);
	    deck.on('fragmentshown', emitState);
	    deck.on('fragmenthidden', emitState);

	    if (controls) {
	      ['.navigate-left', '.navigate-right', '.navigate-up', '.navigate-down'].forEach((selector) => {
	        const button = controls.querySelector(selector);
	        if (!button) return;
	        const replacement = button.cloneNode(true);
	        button.replaceWith(replacement);
	      });

	      const currentControls = document.querySelector('.reveal .controls');
	      if (currentControls) {
	        const supportsPointerEvents = typeof window.PointerEvent === 'function';

	        const handleDirectionalControl = (button) => {
	          debugLog(() => ['control:activate', {
	            role: ctx.state.role,
	            button: button.className,
	            current: normalizeIndices(ctx.deck.getIndices()),
	            activeElement: describeElement(document.activeElement),
	          }]);
	          if (button.matches('.navigate-left')) {
	            ctx.deck.left?.();
	          } else if (button.matches('.navigate-right')) {
	            ctx.deck.right?.();
	          } else if (button.matches('.navigate-up')) {
	            ctx.deck.up?.();
	          } else if (button.matches('.navigate-down')) {
	            ctx.deck.down?.();
	          }
	        };

	        const interceptControlPress = (event) => {
	          const button = event.target?.closest?.('.navigate-left, .navigate-right, .navigate-up, .navigate-down');
	          if (!button) return null;

	          event.preventDefault();
	          event.stopPropagation();
	          if (typeof event.stopImmediatePropagation === 'function') {
	            event.stopImmediatePropagation();
	          }
	          return button;
	        };

	        const interceptControlActivate = (event) => {
	          const button = interceptControlPress(event);
	          if (!button) return;
	          handleDirectionalControl(button);
	        };

	        const interceptControlClick = (event) => {
	          const button = interceptControlPress(event);
	          if (!button) return;
	          // Pointer-originated activations were already handled on pointerdown.
	          // Keep click handling for keyboard/programmatic activation.
	          if (supportsPointerEvents && event.detail !== 0) {
	            return;
	          }
	          handleDirectionalControl(button);
	        };

	        if (supportsPointerEvents) {
	          currentControls.addEventListener('pointerdown', interceptControlActivate, true);
	        } else {
	          currentControls.addEventListener('mousedown', interceptControlActivate, true);
	          currentControls.addEventListener('touchstart', interceptControlActivate, true);
	        }
	        currentControls.addEventListener('click', interceptControlClick, true);
	        ctx.cleanup.push(() => {
	          if (supportsPointerEvents) {
	            currentControls.removeEventListener('pointerdown', interceptControlActivate, true);
	          } else {
	            currentControls.removeEventListener('mousedown', interceptControlActivate, true);
	            currentControls.removeEventListener('touchstart', interceptControlActivate, true);
	          }
	          currentControls.removeEventListener('click', interceptControlClick, true);
	        });
	      }
	    }

	    const interceptDirectionalKeyboard = (event) => {
	      debugLog(() => ['raw-keydown', {
	        key: event.key,
	        defaultPrevented: event.defaultPrevented,
	        target: describeElement(event.target),
	        activeElement: describeElement(document.activeElement),
	      }]);
	      if (event.defaultPrevented) return;
	      if (event.ctrlKey || event.metaKey || event.altKey) return;

	      const isVerticalKey = event.key === 'ArrowUp' || event.key === 'ArrowDown';
	      const isHorizontalKey = event.key === 'ArrowLeft' || event.key === 'ArrowRight';
	      const lowerKey = typeof event.key === 'string' ? event.key.toLowerCase() : '';
	      const isInstructorPauseKey = (ctx.state.role === 'instructor' || ctx.state.role === 'standalone')
	        && (lowerKey === 'b' || lowerKey === 'p');
	      const isStudentPrevKey = ctx.state.role === 'student'
	        && (event.key === 'PageUp' || lowerKey === 'h');
	      const isStudentNextKey = ctx.state.role === 'student'
	        && (event.key === 'PageDown' || event.key === ' ' || event.code === 'Space' || lowerKey === 'l');
	      if (!isVerticalKey && !isHorizontalKey && !isStudentPrevKey && !isStudentNextKey && !isInstructorPauseKey) return;

	      if (ctx.state.role === 'student' && ctx.state.pauseLockedByHost) {
	        event.preventDefault();
	        event.stopPropagation();
	        if (typeof event.stopImmediatePropagation === 'function') {
	          event.stopImmediatePropagation();
	        }
	        return;
	      }

	      const target = event.target;
	      if (
	        target instanceof HTMLElement
	        && (target.isContentEditable
	          || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))
	      ) {
	        return;
	      }

	      event.preventDefault();
	      event.stopPropagation();
	      if (typeof event.stopImmediatePropagation === 'function') {
	        event.stopImmediatePropagation();
	      }

	      debugLog(() => ['keyboard:intercept', {
	        role: ctx.state.role,
	        key: event.key,
	        current: normalizeIndices(ctx.deck.getIndices()),
	        activeElement: describeElement(document.activeElement),
	      }]);

	      if (isInstructorPauseKey) {
	        ctx.deck.togglePause?.();
	      } else if (event.key === 'ArrowUp') {
	        ctx.deck.up?.();
	      } else if (event.key === 'ArrowDown') {
	        ctx.deck.down?.();
	      } else if (event.key === 'ArrowLeft') {
	        ctx.deck.left?.();
	      } else if (event.key === 'ArrowRight') {
	        ctx.deck.right?.();
	      } else if (isStudentPrevKey) {
	        if (lowerKey === 'h') {
	          ctx.deck.left?.();
	        } else {
	          ctx.deck.prev?.();
	        }
	      } else if (isStudentNextKey) {
	        if (lowerKey === 'l') {
	          ctx.deck.right?.();
	        } else {
	          ctx.deck.next?.();
	        }
	      }
	    };

	    window.addEventListener('keydown', interceptDirectionalKeyboard, true);
	    ctx.cleanup.push(() => {
	      window.removeEventListener('keydown', interceptDirectionalKeyboard, true);
	    });
	    deck.on('paused', emitState);
	    deck.on('resumed', emitState);
	    deck.on('resumed', enforcePauseLock);
	    deck.on('overviewshown', emitState);
	    deck.on('overviewhidden', emitState);

	    // Emit state to the host whenever the storyboard strip opens or closes so
	    // the host can reflect the storyboard state in its own UI (overview field).
	    // Bypasses applyingRemote so the host receives confirmation even when the
	    // toggle was triggered by a remote command.
	    const onStoryboardChanged = () => {
	      safePostToParent(ctx, 'state', buildSyncStatusPayload(ctx, 'storyboardChanged'));
	    };
	    window.addEventListener('reveal-storyboard-changed', onStoryboardChanged);

	    // When the instructor clicks a boundary button in the storyboard, relay the
	    // new boundary to the host so it can propagate to the student iframe.
	    // localBoundary:true lets the storyboard skip forward-restriction so the
	    // acting instructor's own view is never blanked.
	    const onBoundaryMoved = (event) => {
	      if (ctx.state.role !== 'instructor') return;
	      const indices = event.detail?.indices;
	      if (!indices) {
	        clearStudentBoundary(ctx, 'instructorCleared');
	        return;
	      }
	      setStudentBoundary(ctx, indices, {
	        reason: 'instructorSet',
	        localBoundary: true,
	        releaseStartH: normalizeIndices(ctx.deck.getIndices()).h,
	      });
	    };
	    window.addEventListener('reveal-storyboard-boundary-moved', onBoundaryMoved);

	    // Relay chalkboard draw/erase events to the host so it can forward them
	    // to downstream viewers. Only relayed when this frame can author state.
	    // The plugin fires 'broadcast' CustomEvents on document; event.content
	    // carries {sender, type:'draw'|'erase', mode, board, fromX/Y, toX/Y, color,
	    // x, y, timestamp} — all coordinates are already in logical space
	    // (divided by canvas scale) so students can replay them at any viewport size.
	    const onChalkboardBroadcast = (event) => {
	      if (!canBroadcastChalkboard(ctx)) return;
	      const c = event.content;
	      if (!c || c.sender !== 'chalkboard-plugin') return;
	      // Normalize f:-1 so strokes are stored under the same key that
	      // getSlideData uses — fragments share one drawing layer per slide.
	      const { h, v } = deck.getIndices();
	      const slide = { h, v, f: -1 };
	      if (c.type === 'draw') {
	        safePostToParent(ctx, 'chalkboardStroke', {
	          mode: c.mode,
	          slide,
	          event: { type: 'draw', x1: c.fromX, y1: c.fromY, x2: c.toX, y2: c.toY, color: c.color, board: c.board, time: c.timestamp },
	        });
	      } else if (c.type === 'erase') {
	        safePostToParent(ctx, 'chalkboardStroke', {
	          mode: c.mode,
	          slide,
	          event: { type: 'erase', x: c.x, y: c.y, board: c.board, time: c.timestamp },
	        });
	      }
	    };
	    document.addEventListener('broadcast', onChalkboardBroadcast);

	    const pauseBlocker = createPauseInputBlocker(ctx);
	    const touchGestureBlocker = createTouchGestureBlocker(ctx);
	    const blockedEvents = ['keydown', 'keyup', 'keypress', 'wheel', 'mousedown', 'mouseup', 'click', 'touchstart', 'touchend', 'pointerdown', 'pointerup'];
	    blockedEvents.forEach((eventName) => {
	      window.addEventListener(eventName, pauseBlocker, true);
	    });
	    window.addEventListener('touchstart', touchGestureBlocker.onTouchStart, { capture: true, passive: true });
	    window.addEventListener('touchmove', touchGestureBlocker.onTouchMove, { capture: true, passive: false });
	    window.addEventListener('touchend', touchGestureBlocker.onTouchEnd, true);
	    window.addEventListener('touchcancel', touchGestureBlocker.onTouchEnd, true);

	    ctx.cleanup.push(() => {
	      deck.off('slidechanged', enforceStudentBounds);
	      deck.off('fragmentshown', enforceStudentBounds);
	      deck.off('fragmenthidden', enforceStudentBounds);
	      deck.off('slidechanged', emitState);
	      deck.off('slidechanged', emitActivityRequest);
	      deck.off('slidechanged', emitActivityPreload);
	      deck.off('slidechanged', flushChalkboardState);
	      deck.off('fragmentshown', emitState);
	      deck.off('fragmenthidden', emitState);
	      deck.off('paused', emitState);
	      deck.off('resumed', emitState);
	      deck.off('resumed', enforcePauseLock);
	      deck.off('overviewshown', emitState);
	      deck.off('overviewhidden', emitState);
	      window.removeEventListener('reveal-storyboard-changed', onStoryboardChanged);
	      window.removeEventListener('reveal-storyboard-boundary-moved', onBoundaryMoved);
	      document.removeEventListener('broadcast', onChalkboardBroadcast);
	      blockedEvents.forEach((eventName) => {
	        window.removeEventListener(eventName, pauseBlocker, true);
	      });
	      window.removeEventListener('touchstart', touchGestureBlocker.onTouchStart, true);
	      window.removeEventListener('touchmove', touchGestureBlocker.onTouchMove, true);
	      window.removeEventListener('touchend', touchGestureBlocker.onTouchEnd, true);
	      window.removeEventListener('touchcancel', touchGestureBlocker.onTouchEnd, true);
	    });
	  }

	  function wireWindowMessageListener(ctx) {
	    const onMessage = (event) => {
	      if (!isAllowedOrigin(event.origin, ctx.config.allowedOrigins)) return;
	      const data = event.data;
	      if (!data || data.type !== ctx.config.messageType) return;

	      if (ctx.config.deckId && data.deckId && data.deckId !== ctx.config.deckId) return;

	      if (data.action === 'command' && data.payload) {
	        applyCommand(ctx, data.payload);
	      }

	      if (data.action === 'requestState') {
	        safePostToParent(ctx, 'state', buildSyncStatusPayload(ctx, 'requestState'));
	      }
	    };

	    window.addEventListener('message', onMessage);
	    ctx.cleanup.push(() => window.removeEventListener('message', onMessage));
	  }

	  function initPlugin(deck) {
	    const config = {
	      ...DEFAULTS,
	      ...(deck.getConfig().iframeSync || {}),
	    };

	    const ctx = {
	      deck,
	      config,
	      cleanup: [],
	      state: {
	        // Always start as 'standalone' until the host explicitly promotes the
	        // role via setRole. This prevents boundary controls from appearing in
	        // any unmanaged context (direct browser, VS Code preview, etc.).
	        role: 'standalone',
	        applyingRemote: false,
	        pauseLockedByHost: false,
	        pauseOverlayEl: null,
	        studentMaxIndices: titleSlideBoundary(),  // default: title slide until instructor progresses
	        hasExplicitBoundary: false,  // true once allowStudentForwardTo/setStudentBoundary received
	        boundaryIsLocal: false,      // true when boundary was set by storyboard button (acting instructor)
	        exactStudentMaxIndices: null,
	        lastAllowedStudentIndices: titleSlideBoundary(),
	        lastSyncedInstructorIndices: null,
	        topSlideFragmentsByH: {},
	        touchGesture: null,
	        releaseStartH: null,
	        releaseEndH: null,
	        standaloneControlRefreshTimer: null,
	        lastPublishedMetadata: null,
	        fragmentBoundaryCueEl: null,
	        lastFragmentBoundarySignature: null,
	      },
	    };

	    debugLog(() => ['init', {
	      role: ctx.state.role,
	      deckId: config.deckId || null,
	      hostOrigin: config.hostOrigin,
	    }]);

	    wireDeckEvents(ctx);
	    wireWindowMessageListener(ctx);
	    wireMetadataObserver(ctx);
	    wrapNavigationMethods(ctx);
	    applyPauseLockUi(ctx);

	    // Initialize navigation controls based on starting role and capabilities.
	    updateNavigationControls(ctx);
	    scheduleStandaloneControlRefresh(ctx, 1000);

	    const api = {
	      version: IFRAME_SYNC_VERSION,
	      getRole: () => ctx.state.role,
	      getStudentBoundary: () => getStudentBoundary(ctx),
	      getCapabilities: () => getRoleCapabilities(ctx),
	      getStatus: () => buildSyncStatusPayload(ctx, 'apiGetStatus'),
	      getFragmentBoundary: () => buildFragmentBoundaryPayload(ctx),
	      getMetadata: () => getPresentationMetadata(),
	      setRole: (role) => {
	        applyRoleChange(ctx, role, 'apiSetRole');
	      },
	      sendState: () => safePostToParent(ctx, 'state', currentDeckState(deck)),
	      sendMetadata: (options) => emitMetadata(ctx, options),
	      sendCustom: (eventName, payload) => safePostToParent(ctx, eventName, payload || {}),
	      chalkboard: {
	        call: (method, ...args) => callChalkboard(ctx, method, args),
	        toggleBoard: () => callChalkboard(ctx, 'toggleChalkboard'),
	        toggleNotes: () => callChalkboard(ctx, 'toggleNotesCanvas'),
	        clear: () => callChalkboard(ctx, 'clear'),
	        reset: () => callChalkboard(ctx, 'reset'),
	      },
	      destroy: () => {
	        if (ctx.state.standaloneControlRefreshTimer) {
	          clearTimeout(ctx.state.standaloneControlRefreshTimer);
	          ctx.state.standaloneControlRefreshTimer = null;
	        }
	        if (ctx.state.pauseOverlayEl) {
	          ctx.state.pauseOverlayEl.remove();
	          ctx.state.pauseOverlayEl = null;
	        }
	        if (ctx.state.fragmentBoundaryCueEl) {
	          ctx.state.fragmentBoundaryCueEl.remove();
	          ctx.state.fragmentBoundaryCueEl = null;
	        }
	        ctx.cleanup.forEach((fn) => fn());
	        ctx.cleanup = [];
	      },
	    };

	    // Assign to window before announceReady so the storyboard can read the
	    // API immediately when it receives the reveal-iframesync-status event.
	    window.RevealIframeSyncAPI = api;

	    if (config.autoAnnounceReady) {
	      announceReady(ctx, 'init');
	      emitActivityRequestForCurrentSlide(ctx);
	      const preloadPayload = buildFutureActivityPreloadPayload(ctx);
	      emitActivityPreloadRequest(ctx, preloadPayload);
	      emitActivityBundlePreloadRequest(ctx, preloadPayload);
	    }

	    return api;
	  }

	  window.RevealIframeSync = window.RevealIframeSync || {
	    id: 'RevealIframeSync',
	    version: IFRAME_SYNC_VERSION,
	    init: initPlugin,
	  };
	})();

	(function (global) {

	  var MODAL_ID = 'img-modal';
	  var MODAL_IMG_ID = 'img-modal-img';
	  var MODAL_CLOSE_ID = 'img-modal-close';
	  var CONTROLLER_GLOBAL_KEY = '__syncdeckImageLightboxController';

	  function closestZoomableImage(target) {
	    var node = target;
	    while (node && node !== document) {
	      if (
	        node.tagName &&
	        node.tagName.toLowerCase() === 'img' &&
	        node.classList &&
	        node.classList.contains('img-zoomable')
	      ) {
	        return node;
	      }
	      node = node.parentNode;
	    }
	    return null;
	  }

	  function ensureModal() {
	    var modal = document.getElementById(MODAL_ID);
	    var image = document.getElementById(MODAL_IMG_ID);
	    var closeButton = document.getElementById(MODAL_CLOSE_ID);

	    if (!modal) {
	      modal = document.createElement('div');
	      modal.id = MODAL_ID;
	      modal.className = 'syncdeck-image-lightbox';
	      modal.setAttribute('role', 'dialog');
	      modal.setAttribute('aria-modal', 'true');
	      modal.setAttribute('aria-label', 'Image preview');
	      document.body.appendChild(modal);
	    } else {
	      modal.classList.add('syncdeck-image-lightbox');
	      if (!modal.getAttribute('role')) modal.setAttribute('role', 'dialog');
	      if (!modal.getAttribute('aria-modal')) modal.setAttribute('aria-modal', 'true');
	      if (!modal.getAttribute('aria-label')) modal.setAttribute('aria-label', 'Image preview');
	    }

	    if (!closeButton) {
	      closeButton = document.createElement('button');
	      closeButton.id = MODAL_CLOSE_ID;
	      closeButton.type = 'button';
	      closeButton.className = 'syncdeck-image-lightbox__close';
	      closeButton.setAttribute('aria-label', 'Close');
	      closeButton.textContent = '\u00d7';
	      modal.appendChild(closeButton);
	    } else {
	      closeButton.classList.add('syncdeck-image-lightbox__close');
	      closeButton.type = 'button';
	      if (!closeButton.getAttribute('aria-label')) closeButton.setAttribute('aria-label', 'Close');
	    }

	    if (!image) {
	      image = document.createElement('img');
	      image.id = MODAL_IMG_ID;
	      image.className = 'syncdeck-image-lightbox__image';
	      image.alt = '';
	      modal.appendChild(image);
	    } else {
	      image.classList.add('syncdeck-image-lightbox__image');
	    }

	    return {
	      modal: modal,
	      image: image,
	      closeButton: closeButton,
	    };
	  }

	  function createController() {
	    var elements = ensureModal();
	    var modal = elements.modal;
	    var image = elements.image;
	    var closeButton = elements.closeButton;
	    var active = true;
	    var previouslyFocusedElement = null;

	    function focusElement(element) {
	      if (!element || typeof element.focus !== 'function') return;
	      try {
	        element.focus({ preventScroll: true });
	      } catch {
	        element.focus();
	      }
	    }

	    function open(src, alt) {
	      var wasOpen;
	      if (!active || !src) return;
	      wasOpen = modal.classList.contains('open');
	      if (!wasOpen) {
	        previouslyFocusedElement = document.activeElement;
	      }
	      image.src = src;
	      image.alt = alt || '';
	      modal.classList.add('open');
	      modal.setAttribute('aria-hidden', 'false');
	      if (!wasOpen) {
	        document.addEventListener('keydown', onKeydown);
	      }
	      focusElement(closeButton);
	    }

	    function openImage(img) {
	      if (!img) return;
	      open(img.currentSrc || img.src, img.alt || '');
	    }

	    function close() {
	      if (!active) return;
	      modal.classList.remove('open');
	      modal.setAttribute('aria-hidden', 'true');
	      document.removeEventListener('keydown', onKeydown);
	      if (previouslyFocusedElement && document.contains(previouslyFocusedElement)) {
	        focusElement(previouslyFocusedElement);
	      }
	      previouslyFocusedElement = null;
	    }

	    function resetModal() {
	      close();
	      image.removeAttribute('src');
	      image.alt = '';
	    }

	    function onDocumentClick(event) {
	      var imageTarget = closestZoomableImage(event.target);
	      if (!imageTarget) return;
	      openImage(imageTarget);
	    }

	    function onModalClick(event) {
	      if (event.target === modal || event.target === image) close();
	    }

	    function onKeydown(event) {
	      if (event.key === 'Escape') close();
	    }

	    closeButton.addEventListener('click', close);
	    modal.addEventListener('click', onModalClick);
	    document.addEventListener('click', onDocumentClick);

	    var isInitiallyOpen = modal.classList.contains('open');
	    modal.setAttribute('aria-hidden', isInitiallyOpen ? 'false' : 'true');
	    if (isInitiallyOpen) {
	      document.addEventListener('keydown', onKeydown);
	    } else {
	      document.removeEventListener('keydown', onKeydown);
	    }

	    var controller = {
	      open: open,
	      openImage: openImage,
	      close: close,
	      destroy: function () {
	        resetModal();
	        active = false;
	        document.removeEventListener('click', onDocumentClick);
	        document.removeEventListener('keydown', onKeydown);
	        modal.removeEventListener('click', onModalClick);
	        closeButton.removeEventListener('click', close);
	        if (global[CONTROLLER_GLOBAL_KEY] === controller) {
	          global[CONTROLLER_GLOBAL_KEY] = null;
	        }
	      },
	      getElement: function () {
	        return modal;
	      },
	    };

	    return controller;
	  }

	  function initSyncDeckImageLightbox() {
	    if (typeof document === 'undefined') return null;
	    if (
	      global[CONTROLLER_GLOBAL_KEY] &&
	      typeof global[CONTROLLER_GLOBAL_KEY].destroy === 'function'
	    ) {
	      global[CONTROLLER_GLOBAL_KEY].destroy();
	    }

	    var controller = createController();
	    global[CONTROLLER_GLOBAL_KEY] = controller;
	    return controller;
	  }

	  global.initSyncDeckImageLightbox = initSyncDeckImageLightbox;
	  global.openImgModal = function (src, alt) {
	    var controller = global[CONTROLLER_GLOBAL_KEY] || initSyncDeckImageLightbox();
	    if (controller) controller.open(src, alt);
	  };
	  global.closeImgModal = function () {
	    var controller = global[CONTROLLER_GLOBAL_KEY] || initSyncDeckImageLightbox();
	    if (controller) controller.close();
	  };
	}(window));

	(function (global) {

	  var HOSTING_STYLE_ID = 'syncdeck-standalone-hosting-styles';
	  var HOSTING_UI_ID = 'syncdeck-standalone-hosting';
	  var HOSTING_CONTROLLER_GLOBAL_KEY = '__syncdeckStandaloneHostingController';
	  var DEFAULT_HOSTING_CTA_LABEL = 'Activate SyncDeck Student';
	  var DEFAULT_HOSTING_ROUTE = '/util/syncdeck/launch-presentation';

	  var REVEAL_DEFAULTS = {
	    hash: true,
	    hashOneBasedIndex: true,
	    transition: 'fade',
	    transitionSpeed: 'fast',
	    backgroundTransition: 'none',
	    center: false,
	    controls: true,
	    controlsLayout: 'edges',
	    progress: true,
	    slideNumber: 'c/t',
	    keyboard: true,
	    touch: true,
	    fragments: true,
	    width: 1600,
	    height: 900,
	    margin: 0.04,
	    minScale: 0.2,
	    maxScale: 2.5,
	  };

	  var IFRAME_SYNC_DEFAULTS = {
	    hostOrigin: '*',
	    allowedOrigins: ['*'],
	    studentCanNavigateBack: true,
	    studentCanNavigateForward: false,
	  };

	  var CHALKBOARD_DEFAULTS = {
	    boardmarkerWidth: 4,
	    chalkWidth: 7,
	  };

	  var STORYBOARD_DEFAULTS = {
	    storyboardId: 'storyboard',
	    trackId: 'storyboard-track',
	    toggleKey: 'm',
	  };

	  var STANDALONE_HOSTING_DEFAULTS = {
	    enabled: true,
	    activeBitsOrigin: null,
	    launchPath: DEFAULT_HOSTING_ROUTE,
	    presentationUrl: null,
	    ctaLabel: DEFAULT_HOSTING_CTA_LABEL,
	    ctaTimeoutMs: 9000,
	    logoUrl: null,
	    navigate: null,
	  };

	  function merge(target, source) {
	    return Object.assign({}, target || {}, source || {});
	  }

	  function trimToNull(value) {
	    if (typeof value !== 'string') return null;
	    var trimmed = value.trim();
	    return trimmed ? trimmed : null;
	  }

	  function readRequiredString(value, fieldName) {
	    var normalized = trimToNull(value);
	    if (!normalized) {
	      throw new Error('Missing ' + fieldName);
	    }
	    return normalized;
	  }

	  function parseAbsoluteHttpUrl(value, fieldName) {
	    var normalized = readRequiredString(value, fieldName);
	    var parsed;
	    if (!/^https?:\/\//i.test(normalized)) {
	      throw new Error('Invalid ' + fieldName);
	    }
	    try {
	      parsed = new URL(normalized);
	    } catch {
	      throw new Error('Invalid ' + fieldName);
	    }

	    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
	      throw new Error('Invalid ' + fieldName);
	    }

	    return parsed;
	  }

	  function normalizeActiveBitsOrigin(value) {
	    var parsed = parseAbsoluteHttpUrl(value, 'ActiveBits origin');
	    if (
	      parsed.username ||
	      parsed.password ||
	      parsed.search ||
	      parsed.hash ||
	      parsed.pathname !== '/'
	    ) {
	      throw new Error('Invalid ActiveBits origin');
	    }
	    return parsed.origin;
	  }

	  function normalizeLaunchPath(value) {
	    var normalized = trimToNull(value) || DEFAULT_HOSTING_ROUTE;
	    if (/[\\\r\n]/.test(normalized) || /^\/\//.test(normalized) || /^[a-z][a-z0-9+.-]*:/i.test(normalized)) {
	      throw new Error('Invalid launch path');
	    }
	    if (normalized.charAt(0) !== '/') {
	      normalized = '/' + normalized;
	    }
	    if (/^\/\//.test(normalized)) {
	      throw new Error('Invalid launch path');
	    }
	    return normalized;
	  }

	  function getRuntimeBaseUrl() {
	    if (global.__syncdeckRuntimeBaseUrl) return global.__syncdeckRuntimeBaseUrl;

	    if (typeof document === 'undefined') return '';

	    var currentScript = document.currentScript;
	    if (currentScript && currentScript.src) {
	      global.__syncdeckRuntimeBaseUrl = new URL('.', currentScript.src).toString();
	      return global.__syncdeckRuntimeBaseUrl;
	    }

	    var scripts = document.getElementsByTagName('script');
	    for (var index = scripts.length - 1; index >= 0; index -= 1) {
	      var script = scripts[index];
	      var src = script && script.src;
	      if (!src) continue;
	      if (/syncdeck-reveal\.js(?:[?#].*)?$/.test(src)) {
	        global.__syncdeckRuntimeBaseUrl = new URL('.', src).toString();
	        return global.__syncdeckRuntimeBaseUrl;
	      }
	    }

	    var href = global.location && global.location.href ? global.location.href : 'http://localhost/';
	    global.__syncdeckRuntimeBaseUrl = new URL('./', href).toString();
	    return global.__syncdeckRuntimeBaseUrl;
	  }

	  function buildDefaultLogoUrl() {
	    return new URL('assets/syncdeck.png', getRuntimeBaseUrl()).toString();
	  }

	  function buildCanonicalPresentationUrl(explicitUrl) {
	    var currentUrl;
	    if (explicitUrl != null) {
	      currentUrl = parseAbsoluteHttpUrl(explicitUrl, 'presentation URL');
	    } else {
	      if (!global.location || !global.location.href) {
	        throw new Error('Missing presentation URL');
	      }

	      currentUrl = new URL(global.location.href);
	      if (currentUrl.protocol !== 'http:' && currentUrl.protocol !== 'https:') {
	        throw new Error('Invalid presentation URL');
	      }
	    }
	    currentUrl.hash = '';
	    return currentUrl.toString();
	  }

	  function getNavigateImplementation(config) {
	    if (config && typeof config.navigate === 'function') return config.navigate;
	    return function (url) {
	      global.location.assign(url);
	    };
	  }

	  function buildSyncDeckLaunchUrl(params) {
	    var options = params || {};
	    var activeBitsOrigin = normalizeActiveBitsOrigin(options.activeBitsOrigin);
	    var launchPath = normalizeLaunchPath(options.launchPath);
	    var presentationUrl = buildCanonicalPresentationUrl(options.presentationUrl);
	    var launchUrl = new URL(launchPath, activeBitsOrigin);
	    launchUrl.searchParams.set('presentationUrl', presentationUrl);
	    return launchUrl.toString();
	  }

	  function launchPresentationInSyncDeck(params) {
	    var options = params || {};
	    var navigate = getNavigateImplementation(options);
	    var launchUrl = buildSyncDeckLaunchUrl(options);
	    navigate(launchUrl);
	    return launchUrl;
	  }

	  function buildPlugins() {
	    return [global.RevealNotes, global.RevealChalkboard, global.RevealIframeSync].filter(Boolean);
	  }

	  function mergePlugins(customPlugins, requiredPlugins) {
	    var merged = [];
	    var seenIds = Object.create(null);
	    var sources = [
	      { plugins: Array.isArray(customPlugins) ? customPlugins : [], required: false },
	      { plugins: Array.isArray(requiredPlugins) ? requiredPlugins : [], required: true },
	    ];

	    for (var sourceIndex = 0; sourceIndex < sources.length; sourceIndex += 1) {
	      var source = sources[sourceIndex];
	      var allPlugins = source.plugins;
	      for (var i = 0; i < allPlugins.length; i += 1) {
	        var plugin = allPlugins[i];
	        if (!plugin) continue;
	        if (plugin.id) {
	          if (Object.prototype.hasOwnProperty.call(seenIds, plugin.id)) {
	            if (source.required) {
	              merged[seenIds[plugin.id]] = plugin;
	            }
	            continue;
	          }
	          seenIds[plugin.id] = merged.length;
	        } else if (merged.indexOf(plugin) !== -1) {
	          continue;
	        }
	        merged.push(plugin);
	      }
	    }

	    return merged;
	  }

	  function runAfterInit(callback, revealGlobal) {
	    try {
	      return Promise.resolve(callback(revealGlobal)).catch(function (error) {
	        if (typeof global.console !== 'undefined' && typeof global.console.error === 'function') {
	          global.console.error('[syncdeck-bootstrap] afterInit callback failed:', error);
	        }
	      });
	    } catch (error) {
	      if (typeof global.console !== 'undefined' && typeof global.console.error === 'function') {
	        global.console.error('[syncdeck-bootstrap] afterInit callback failed:', error);
	      }
	      return Promise.resolve();
	    }
	  }

	  function sanitizeChalkboardConfig(chalkboardConfig) {
	    if (chalkboardConfig && Object.prototype.hasOwnProperty.call(chalkboardConfig, 'storage')) {
	      var sanitized = merge(chalkboardConfig);
	      delete sanitized.storage;
	      if (typeof global.console !== 'undefined' && typeof global.console.warn === 'function') {
	        global.console.warn(
	          '[syncdeck-bootstrap] Ignoring chalkboard.storage: host-managed state is required.'
	        );
	      }
	      return sanitized;
	    }
	    return chalkboardConfig;
	  }

	  function normalizeStandaloneHostingConfig(config) {
	    if (config === false || config == null) return null;

	    var normalized = merge(STANDALONE_HOSTING_DEFAULTS, config);
	    if (normalized.enabled === false) return null;

	    if (!trimToNull(normalized.activeBitsOrigin)) {
	      return null;
	    }

	    normalized.activeBitsOrigin = normalizeActiveBitsOrigin(normalized.activeBitsOrigin);
	    normalized.launchPath = normalizeLaunchPath(normalized.launchPath);
	    normalized.ctaLabel = trimToNull(normalized.ctaLabel) || DEFAULT_HOSTING_CTA_LABEL;
	    normalized.logoUrl = trimToNull(normalized.logoUrl) || buildDefaultLogoUrl();
	    normalized.ctaTimeoutMs = Number(normalized.ctaTimeoutMs);
	    if (!Number.isFinite(normalized.ctaTimeoutMs) || normalized.ctaTimeoutMs < 0) {
	      normalized.ctaTimeoutMs = STANDALONE_HOSTING_DEFAULTS.ctaTimeoutMs;
	    }

	    if (normalized.presentationUrl != null) {
	      normalized.presentationUrl = buildCanonicalPresentationUrl(normalized.presentationUrl);
	    }

	    return normalized;
	  }

	  function isTopLevelPresentationContext() {
	    if (typeof global.__syncdeckStandaloneHostingTopLevelOverride === 'boolean') {
	      return global.__syncdeckStandaloneHostingTopLevelOverride;
	    }
	    try {
	      return global.top === global;
	    } catch {
	      return false;
	    }
	  }

	  function ensureStandaloneHostingStyles() {
	    if (typeof document === 'undefined') return;
	    if (document.getElementById(HOSTING_STYLE_ID)) return;

	    var style = document.createElement('style');
	    style.id = HOSTING_STYLE_ID;
	    style.textContent = ''
	      + '#' + HOSTING_UI_ID + ' {'
	      + ' position: fixed;'
	      + ' top: 20px;'
	      + ' right: 20px;'
	      + ' z-index: 32;'
	      + ' max-width: min(420px, calc(100vw - 32px));'
	      + ' font-family: "Avenir Next", "Segoe UI", sans-serif;'
	      + ' color: #f8fafc;'
	      + ' opacity: 0;'
	      + ' transform: translateY(-10px);'
	      + ' pointer-events: none;'
	      + ' transition: opacity 180ms ease, transform 180ms ease;'
	      + '}'
	      + '#' + HOSTING_UI_ID + '[data-visible="true"] {'
	      + ' opacity: 1;'
	      + ' transform: translateY(0);'
	      + ' pointer-events: auto;'
	      + '}'
	      + '#' + HOSTING_UI_ID + ' .syncdeck-standalone-hosting__panel {'
	      + ' display: flex;'
	      + ' align-items: center;'
	      + ' gap: 12px;'
	      + ' padding: 12px 14px;'
	      + ' border-radius: 18px;'
	      + ' background: rgba(15, 23, 42, 0.94);'
	      + ' border: 1px solid rgba(148, 163, 184, 0.28);'
	      + ' box-shadow: 0 18px 48px rgba(15, 23, 42, 0.35);'
	      + ' backdrop-filter: blur(12px);'
	      + '}'
	      + '#' + HOSTING_UI_ID + ' .syncdeck-standalone-hosting__logo {'
	      + ' width: 42px;'
	      + ' height: 42px;'
	      + ' flex: 0 0 auto;'
	      + ' object-fit: contain;'
	      + ' border-radius: 12px;'
	      + ' background: rgba(255, 255, 255, 0.08);'
	      + ' padding: 6px;'
	      + '}'
	      + '#' + HOSTING_UI_ID + ' .syncdeck-standalone-hosting__actions {'
	      + ' display: flex;'
	      + ' align-items: center;'
	      + ' gap: 10px;'
	      + '}'
	      + '#' + HOSTING_UI_ID + ' .syncdeck-standalone-hosting__button {'
	      + ' appearance: none;'
	      + ' border: none;'
	      + ' border-radius: 999px;'
	      + ' padding: 10px 16px;'
	      + ' font: inherit;'
	      + ' font-size: 13px;'
	      + ' font-weight: 700;'
	      + ' cursor: pointer;'
	      + ' color: #082f49;'
	      + ' background: linear-gradient(135deg, #f8fafc 0%, #7dd3fc 100%);'
	      + ' white-space: nowrap;'
	      + '}'
	      + '@media (max-width: 720px) {'
	      + ' #' + HOSTING_UI_ID + ' {'
	      + '  top: 12px;'
	      + '  right: 12px;'
	      + '  left: 12px;'
	      + '  max-width: none;'
	      + ' }'
	      + ' #' + HOSTING_UI_ID + ' .syncdeck-standalone-hosting__panel {'
	      + '  align-items: flex-start;'
	      + ' }'
	      + ' #' + HOSTING_UI_ID + ' .syncdeck-standalone-hosting__actions {'
	      + '  width: 100%;'
	      + '  margin-left: 0;'
	      + ' }'
	      + ' #' + HOSTING_UI_ID + ' .syncdeck-standalone-hosting__button {'
	      + '  width: 100%;'
	      + ' }'
	      + '}';
	    document.head.appendChild(style);
	  }

	  function createStandaloneHostingUi(config) {
	    if (typeof document === 'undefined' || !config) return null;

	    ensureStandaloneHostingStyles();

	    var existing = document.getElementById(HOSTING_UI_ID);
	    if (existing) {
	      existing.remove();
	    }

	    var root = document.createElement('div');
	    root.id = HOSTING_UI_ID;
	    root.setAttribute('data-visible', 'false');
	    root.setAttribute('data-state', 'idle');

	    var panel = document.createElement('div');
	    panel.className = 'syncdeck-standalone-hosting__panel';

	    var logo = document.createElement('img');
	    logo.className = 'syncdeck-standalone-hosting__logo';
	    logo.alt = 'SyncDeck';
	    logo.src = config.logoUrl;
	    panel.appendChild(logo);

	    var actions = document.createElement('div');
	    actions.className = 'syncdeck-standalone-hosting__actions';

	    var button = document.createElement('button');
	    button.type = 'button';
	    button.className = 'syncdeck-standalone-hosting__button';
	    button.textContent = config.ctaLabel;
	    button.setAttribute('aria-label', config.ctaLabel);
	    actions.appendChild(button);

	    panel.appendChild(actions);
	    root.appendChild(panel);
	    document.body.appendChild(root);

	    var hideTimer = null;
	    var active = true;

	    function applyVisibilityState(visible) {
	      root.setAttribute('data-visible', visible ? 'true' : 'false');
	      root.setAttribute('aria-hidden', visible ? 'false' : 'true');
	      if (visible) {
	        root.removeAttribute('inert');
	        button.disabled = false;
	        button.tabIndex = 0;
	      } else {
	        root.setAttribute('inert', '');
	        button.disabled = true;
	        button.tabIndex = -1;
	      }
	    }

	    function clearHideTimer() {
	      if (!hideTimer) return;
	      clearTimeout(hideTimer);
	      hideTimer = null;
	    }

	    function scheduleHide() {
	      clearHideTimer();
	      if (config.ctaTimeoutMs <= 0) return;
	      hideTimer = global.setTimeout(function () {
	        if (!active) return;
	        applyVisibilityState(false);
	      }, config.ctaTimeoutMs);
	    }

	    function onClick() {
	      launchPresentationInSyncDeck(config);
	    }

	    button.addEventListener('click', onClick);
	    applyVisibilityState(false);

	    return {
	      show: function () {
	        if (!active) return;
	        applyVisibilityState(true);
	        scheduleHide();
	      },
	      hide: function () {
	        if (!active) return;
	        clearHideTimer();
	        applyVisibilityState(false);
	      },
	      syncRole: function (role) {
	        if (role === 'standalone') {
	          this.show();
	        } else {
	          this.hide();
	        }
	      },
	      destroy: function () {
	        active = false;
	        clearHideTimer();
	        button.removeEventListener('click', onClick);
	        root.remove();
	      },
	      getElement: function () {
	        return root;
	      },
	    };
	  }

	  function installStandaloneHostingController(config) {
	    if (global[HOSTING_CONTROLLER_GLOBAL_KEY] && typeof global[HOSTING_CONTROLLER_GLOBAL_KEY].destroy === 'function') {
	      global[HOSTING_CONTROLLER_GLOBAL_KEY].destroy();
	      global[HOSTING_CONTROLLER_GLOBAL_KEY] = null;
	    }

	    var normalizedConfig;
	    try {
	      normalizedConfig = normalizeStandaloneHostingConfig(config);
	    } catch (error) {
	      if (typeof global.console !== 'undefined' && typeof global.console.warn === 'function') {
	        global.console.warn('[syncdeck-bootstrap] Unable to enable standalone hosting CTA:', error);
	      }
	      return null;
	    }

	    if (!normalizedConfig) return null;
	    if (!isTopLevelPresentationContext()) return null;

	    var ui = createStandaloneHostingUi(normalizedConfig);
	    if (!ui) return null;

	    function syncFromApi() {
	      var role = null;
	      if (global.RevealIframeSyncAPI && typeof global.RevealIframeSyncAPI.getRole === 'function') {
	        role = global.RevealIframeSyncAPI.getRole();
	      }
	      ui.syncRole(role || 'standalone');
	    }

	    function onStatus(event) {
	      var role = event && event.detail ? event.detail.role : null;
	      ui.syncRole(role || 'standalone');
	    }

	    global.addEventListener('reveal-iframesync-status', onStatus);

	    var controller = {
	      destroy: function () {
	        global.removeEventListener('reveal-iframesync-status', onStatus);
	        ui.destroy();
	        if (global[HOSTING_CONTROLLER_GLOBAL_KEY] === controller) {
	          global[HOSTING_CONTROLLER_GLOBAL_KEY] = null;
	        }
	      },
	      ui: ui,
	      config: normalizedConfig,
	      syncFromApi: syncFromApi,
	    };

	    global[HOSTING_CONTROLLER_GLOBAL_KEY] = controller;
	    return controller;
	  }

	  function initSyncDeckReveal(config) {
	    var cfg = config || {};
	    if (!cfg.deckId) {
	      throw new Error('initSyncDeckReveal requires config.deckId');
	    }
	    if (!global.Reveal || typeof global.Reveal.initialize !== 'function') {
	      throw new Error('Reveal.js must be loaded before initSyncDeckReveal');
	    }

	    var revealConfig = merge(REVEAL_DEFAULTS, cfg.revealOverrides);
	    revealConfig.iframeSync = merge(
	      merge(IFRAME_SYNC_DEFAULTS, { deckId: cfg.deckId }),
	      cfg.iframeSyncOverrides
	    );

	    revealConfig.chalkboard = sanitizeChalkboardConfig(
	      merge(CHALKBOARD_DEFAULTS, cfg.chalkboardOverrides)
	    );
	    revealConfig.plugins = mergePlugins(revealConfig.plugins, buildPlugins());

	    var standaloneHostingController = installStandaloneHostingController(cfg.standaloneHosting);
	    var afterInit = cfg.afterInit;
	    if (standaloneHostingController) {
	      afterInit = function (revealGlobal) {
	        standaloneHostingController.syncFromApi();
	        if (typeof cfg.afterInit === 'function') {
	          return cfg.afterInit(revealGlobal);
	        }
	        return undefined;
	      };
	    }

	    var initResult = global.Reveal.initialize(revealConfig);

	    if (typeof global.initRevealStoryboard === 'function') {
	      var storyboard = merge(STORYBOARD_DEFAULTS, cfg.storyboard);
	      global.initRevealStoryboard({
	        reveal: global.Reveal,
	        storyboardId: storyboard.storyboardId,
	        trackId: storyboard.trackId,
	        toggleKey: storyboard.toggleKey,
	      });
	    }

	    if (cfg.imageLightbox === false) {
	      if (
	        global.__syncdeckImageLightboxController &&
	        typeof global.__syncdeckImageLightboxController.destroy === 'function'
	      ) {
	        global.__syncdeckImageLightboxController.destroy();
	      }
	    } else if (typeof global.initSyncDeckImageLightbox === 'function') {
	      global.initSyncDeckImageLightbox();
	    }

	    if (typeof afterInit === 'function') {
	      if (initResult && typeof initResult.then === 'function') {
	        initResult.then(
	          function () {
	            runAfterInit(afterInit, global.Reveal);
	          },
	          function (error) {
	            if (typeof global.console !== 'undefined' && typeof global.console.error === 'function') {
	              global.console.error('[syncdeck-bootstrap] Reveal.initialize failed before afterInit:', error);
	            }
	          }
	        );
	      } else {
	        runAfterInit(afterInit, global.Reveal);
	      }
	    }

	    return initResult;
	  }

	  global.buildSyncDeckLaunchUrl = buildSyncDeckLaunchUrl;
	  global.launchPresentationInSyncDeck = launchPresentationInSyncDeck;
	  global.initSyncDeckReveal = initSyncDeckReveal;
	}(window));

	if (typeof window !== 'undefined') {
	  if (Ae && !Ae.id) {
	    Ae.id = 'notes';
	  }
	  window.Reveal = window.Reveal || B$1;
	  window.RevealNotes = window.RevealNotes || Ae;
	}

})();

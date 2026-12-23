// node_modules/d3-force/src/center.js
function e(e, t) {
	var n, r = 1;
	e ??= 0, t ??= 0;
	function i() {
		var i, a = n.length, o, s = 0, c = 0;
		for (i = 0; i < a; ++i) o = n[i], s += o.x, c += o.y;
		for (s = (s / a - e) * r, c = (c / a - t) * r, i = 0; i < a; ++i) o = n[i], o.x -= s, o.y -= c;
	}
	return i.initialize = function(e) {
		n = e;
	}, i.x = function(t) {
		return arguments.length ? (e = +t, i) : e;
	}, i.y = function(e) {
		return arguments.length ? (t = +e, i) : t;
	}, i.strength = function(e) {
		return arguments.length ? (r = +e, i) : r;
	}, i;
}
function t(e, t, n, r) {
	if (isNaN(t) || isNaN(n)) return e;
	var i, a = e._root, o = { data: r }, s = e._x0, c = e._y0, l = e._x1, u = e._y1, d, f, p, m, h, g, _, v;
	if (!a) return e._root = o, e;
	for (; a.length;) if ((h = t >= (d = (s + l) / 2)) ? s = d : l = d, (g = n >= (f = (c + u) / 2)) ? c = f : u = f, i = a, !(a = a[_ = g << 1 | h])) return i[_] = o, e;
	if (p = +e._x.call(null, a.data), m = +e._y.call(null, a.data), t === p && n === m) return o.next = a, i ? i[_] = o : e._root = o, e;
	do
		i = i ? i[_] = [
			,
			,
			,
			,
		] : e._root = [
			,
			,
			,
			,
		], (h = t >= (d = (s + l) / 2)) ? s = d : l = d, (g = n >= (f = (c + u) / 2)) ? c = f : u = f;
	while ((_ = g << 1 | h) == (v = (m >= f) << 1 | p >= d));
	return i[v] = a, i[_] = o, e;
}
function n(e, t, n, r, i) {
	this.node = e, this.x0 = t, this.y0 = n, this.x1 = r, this.y1 = i;
}
function r(e) {
	return e[0];
}
function i(e) {
	return e[1];
}
function a(e, t, n) {
	var a = new o(t ?? r, n ?? i, NaN, NaN, NaN, NaN);
	return e == null ? a : a.addAll(e);
}
function o(e, t, n, r, i, a) {
	this._x = e, this._y = t, this._x0 = n, this._y0 = r, this._x1 = i, this._y1 = a, this._root = void 0;
}
function s(e) {
	for (var t = { data: e.data }, n = t; e = e.next;) n = n.next = { data: e.data };
	return t;
}
var c = a.prototype = o.prototype;
c.copy = function() {
	var e = new o(this._x, this._y, this._x0, this._y0, this._x1, this._y1), t = this._root, n, r;
	if (!t) return e;
	if (!t.length) return e._root = s(t), e;
	for (n = [{
		source: t,
		target: e._root = [
			,
			,
			,
			,
		]
	}]; t = n.pop();) for (var i = 0; i < 4; ++i) (r = t.source[i]) && (r.length ? n.push({
		source: r,
		target: t.target[i] = [
			,
			,
			,
			,
		]
	}) : t.target[i] = s(r));
	return e;
}, c.add = function(e) {
	let n = +this._x.call(null, e), r = +this._y.call(null, e);
	return t(this.cover(n, r), n, r, e);
}, c.addAll = function(e) {
	Array.isArray(e) || (e = Array.from(e));
	let n = e.length, r = new Float64Array(n), i = new Float64Array(n), a = 1e400, o = a, s = -a, c = s;
	for (let t = 0, l, u, d; t < n; ++t) isNaN(u = +this._x.call(null, l = e[t])) || isNaN(d = +this._y.call(null, l)) ? r[t] = NaN : (r[t] = u, i[t] = d, u < a && (a = u), u > s && (s = u), d < o && (o = d), d > c && (c = d));
	if (a > s || o > c) return this;
	this.cover(a, o).cover(s, c);
	for (let a = 0; a < n; ++a) t(this, r[a], i[a], e[a]);
	return this;
}, c.cover = function(e, t) {
	if (isNaN(e = +e) || isNaN(t = +t)) return this;
	var n = this._x0, r = this._y0, i = this._x1, a = this._y1;
	if (isNaN(n)) i = (n = Math.floor(e)) + 1, a = (r = Math.floor(t)) + 1;
	else {
		for (var o = i - n || 1, s = this._root, c, l; n > e || e >= i || r > t || t >= a;) switch (l = (t < r) << 1 | e < n, c = [
			,
			,
			,
			,
		], c[l] = s, s = c, o *= 2, l) {
			case 0:
				i = n + o, a = r + o;
				break;
			case 1:
				n = i - o, a = r + o;
				break;
			case 2:
				i = n + o, r = a - o;
				break;
			case 3: n = i - o, r = a - o;
		}
		this._root && this._root.length && (this._root = s);
	}
	return this._x0 = n, this._y0 = r, this._x1 = i, this._y1 = a, this;
}, c.data = function() {
	var e = [];
	return this.visit(function(t) {
		if (!t.length) do
			e.push(t.data);
		while (t = t.next);
	}), e;
}, c.extent = function(e) {
	return arguments.length ? this.cover(+e[0][0], +e[0][1]).cover(+e[1][0], +e[1][1]) : isNaN(this._x0) ? void 0 : [[this._x0, this._y0], [this._x1, this._y1]];
}, c.find = function(e, t, r) {
	var i, a = this._x0, o = this._y0, s, c, l, u, d = this._x1, f = this._y1, p = [], m = this._root, h, g;
	for (m && p.push(new n(m, a, o, d, f)), r == null ? r = 1e400 : (a = e - r, o = t - r, d = e + r, f = t + r, r *= r); h = p.pop();) if (!(!(m = h.node) || (s = h.x0) > d || (c = h.y0) > f || (l = h.x1) < a || (u = h.y1) < o)) {
		if (m.length) {
			var _ = (s + l) / 2, v = (c + u) / 2;
			p.push(new n(m[3], _, v, l, u), new n(m[2], s, v, _, u), new n(m[1], _, c, l, v), new n(m[0], s, c, _, v)), (g = (t >= v) << 1 | e >= _) && (h = p[p.length - 1], p[p.length - 1] = p[p.length - 1 - g], p[p.length - 1 - g] = h);
		} else {
			var y = e - +this._x.call(null, m.data), b = t - +this._y.call(null, m.data), x = y * y + b * b;
			if (x < r) {
				var S = Math.sqrt(r = x);
				a = e - S, o = t - S, d = e + S, f = t + S, i = m.data;
			}
		}
	}
	return i;
}, c.remove = function(e) {
	if (isNaN(u = +this._x.call(null, e)) || isNaN(d = +this._y.call(null, e))) return this;
	var t, n = this._root, r, i, a, o = this._x0, s = this._y0, c = this._x1, l = this._y1, u, d, f, p, m, h, g, _;
	if (!n) return this;
	if (n.length) for (;;) {
		if ((m = u >= (f = (o + c) / 2)) ? o = f : c = f, (h = d >= (p = (s + l) / 2)) ? s = p : l = p, t = n, !(n = n[g = h << 1 | m])) return this;
		if (!n.length) break;
		(t[g + 1 & 3] || t[g + 2 & 3] || t[g + 3 & 3]) && (r = t, _ = g);
	}
	for (; n.data !== e;) if (i = n, !(n = n.next)) return this;
	return (a = n.next) && delete n.next, i ? (a ? i.next = a : delete i.next, this) : t ? (a ? t[g] = a : delete t[g], (n = t[0] || t[1] || t[2] || t[3]) && n === (t[3] || t[2] || t[1] || t[0]) && !n.length && (r ? r[_] = n : this._root = n), this) : (this._root = a, this);
}, c.removeAll = function(e) {
	for (var t = 0, n = e.length; t < n; ++t) this.remove(e[t]);
	return this;
}, c.root = function() {
	return this._root;
}, c.size = function() {
	var e = 0;
	return this.visit(function(t) {
		if (!t.length) do
			++e;
		while (t = t.next);
	}), e;
}, c.visit = function(e) {
	var t = [], r, i = this._root, a, o, s, c, l;
	for (i && t.push(new n(i, this._x0, this._y0, this._x1, this._y1)); r = t.pop();) if (!e(i = r.node, o = r.x0, s = r.y0, c = r.x1, l = r.y1) && i.length) {
		var u = (o + c) / 2, d = (s + l) / 2;
		(a = i[3]) && t.push(new n(a, u, d, c, l)), (a = i[2]) && t.push(new n(a, o, d, u, l)), (a = i[1]) && t.push(new n(a, u, s, c, d)), (a = i[0]) && t.push(new n(a, o, s, u, d));
	}
	return this;
}, c.visitAfter = function(e) {
	var t = [], r = [], i;
	for (this._root && t.push(new n(this._root, this._x0, this._y0, this._x1, this._y1)); i = t.pop();) {
		var a = i.node;
		if (a.length) {
			var o, s = i.x0, c = i.y0, l = i.x1, u = i.y1, d = (s + l) / 2, f = (c + u) / 2;
			(o = a[0]) && t.push(new n(o, s, c, d, f)), (o = a[1]) && t.push(new n(o, d, c, l, f)), (o = a[2]) && t.push(new n(o, s, f, d, u)), (o = a[3]) && t.push(new n(o, d, f, l, u));
		}
		r.push(i);
	}
	for (; i = r.pop();) e(i.node, i.x0, i.y0, i.x1, i.y1);
	return this;
}, c.x = function(e) {
	return arguments.length ? (this._x = e, this) : this._x;
}, c.y = function(e) {
	return arguments.length ? (this._y = e, this) : this._y;
};
// node_modules/d3-force/src/constant.js
function l(e) {
	return function() {
		return e;
	};
}
// node_modules/d3-force/src/jiggle.js
function u(e) {
	return (e() - .5) * 1e-6;
}
// node_modules/d3-force/src/collide.js
function d(e) {
	return e.x + e.vx;
}
function f(e) {
	return e.y + e.vy;
}
function p(e) {
	var t, n, r, i = 1, o = 1;
	typeof e != "function" && (e = l(e == null ? 1 : +e));
	function s() {
		for (var e, s = t.length, l, p, m, h, g, _, v = 0; v < o; ++v) for (l = a(t, d, f).visitAfter(c), e = 0; e < s; ++e) p = t[e], g = n[p.index], _ = g * g, m = p.x + p.vx, h = p.y + p.vy, l.visit(y);
		function y(e, t, n, a, o) {
			var s = e.data, c = e.r, l = g + c;
			if (s) {
				if (s.index > p.index) {
					var d = m - s.x - s.vx, f = h - s.y - s.vy, v = d * d + f * f;
					v < l * l && (d === 0 && (d = u(r), v += d * d), f === 0 && (f = u(r), v += f * f), v = (l - (v = Math.sqrt(v))) / v * i, p.vx += (d *= v) * (l = (c *= c) / (_ + c)), p.vy += (f *= v) * l, s.vx -= d * (l = 1 - l), s.vy -= f * l);
				}
			} else return t > m + l || a < m - l || n > h + l || o < h - l;
		}
	}
	function c(e) {
		if (e.data) return e.r = n[e.data.index];
		for (var t = e.r = 0; t < 4; ++t) e[t] && e[t].r > e.r && (e.r = e[t].r);
	}
	function p() {
		if (t) {
			var r, i = t.length, a;
			for (n = Array(i), r = 0; r < i; ++r) a = t[r], n[a.index] = +e(a, r, t);
		}
	}
	return s.initialize = function(e, n) {
		t = e, r = n, p();
	}, s.iterations = function(e) {
		return arguments.length ? (o = +e, s) : o;
	}, s.strength = function(e) {
		return arguments.length ? (i = +e, s) : i;
	}, s.radius = function(t) {
		return arguments.length ? (e = typeof t == "function" ? t : l(+t), p(), s) : e;
	}, s;
}
// node_modules/d3-force/src/link.js
function m(e) {
	return e.index;
}
function h(e, t) {
	var n = e.get(t);
	if (!n) throw Error("node not found: " + t);
	return n;
}
function g(e) {
	var t = m, n = function(e) {
		return 1 / Math.min(s[e.source.index], s[e.target.index]);
	}, r, i = l(30), a, o, s, c, d, f = 1;
	e ??= [];
	function p(t) {
		for (var n = 0, i = e.length; n < f; ++n) for (var o = 0, s, l, p, m, h, g, _; o < i; ++o) s = e[o], l = s.source, p = s.target, m = p.x + p.vx - l.x - l.vx || u(d), h = p.y + p.vy - l.y - l.vy || u(d), g = Math.sqrt(m * m + h * h), g = (g - a[o]) / g * t * r[o], m *= g, h *= g, p.vx -= m * (_ = c[o]), p.vy -= h * _, l.vx += m * (_ = 1 - _), l.vy += h * _;
	}
	function g() {
		if (o) {
			var n, i = o.length, l = e.length, u = new Map(o.map((e, n) => [t(e, n, o), e])), d;
			for (n = 0, s = Array(i); n < l; ++n) d = e[n], d.index = n, typeof d.source != "object" && (d.source = h(u, d.source)), typeof d.target != "object" && (d.target = h(u, d.target)), s[d.source.index] = (s[d.source.index] || 0) + 1, s[d.target.index] = (s[d.target.index] || 0) + 1;
			for (n = 0, c = Array(l); n < l; ++n) d = e[n], c[n] = s[d.source.index] / (s[d.source.index] + s[d.target.index]);
			r = Array(l), _(), a = Array(l), v();
		}
	}
	function _() {
		if (o) for (var t = 0, i = e.length; t < i; ++t) r[t] = +n(e[t], t, e);
	}
	function v() {
		if (o) for (var t = 0, n = e.length; t < n; ++t) a[t] = +i(e[t], t, e);
	}
	return p.initialize = function(e, t) {
		o = e, d = t, g();
	}, p.links = function(t) {
		return arguments.length ? (e = t, g(), p) : e;
	}, p.id = function(e) {
		return arguments.length ? (t = e, p) : t;
	}, p.iterations = function(e) {
		return arguments.length ? (f = +e, p) : f;
	}, p.strength = function(e) {
		return arguments.length ? (n = typeof e == "function" ? e : l(+e), _(), p) : n;
	}, p.distance = function(e) {
		return arguments.length ? (i = typeof e == "function" ? e : l(+e), v(), p) : i;
	}, p;
}
// node_modules/d3-dispatch/dist/d3-dispatch.mjs
var _ = { value: () => {} };
function v() {
	for (var e = 0, t = arguments.length, n = {}, r; e < t; ++e) {
		if (!(r = arguments[e] + "") || r in n || /[\s.]/.test(r)) throw Error("illegal type: " + r);
		n[r] = [];
	}
	return new y(n);
}
function y(e) {
	this._ = e;
}
function b(e, t) {
	return e.trim().split(/^|\s+/).map(function(e) {
		var n = "", r = e.indexOf(".");
		if (r >= 0 && (n = e.slice(r + 1), e = e.slice(0, r)), e && !t.hasOwnProperty(e)) throw Error("unknown type: " + e);
		return {
			type: e,
			name: n
		};
	});
}
y.prototype = v.prototype = {
	constructor: y,
	on: function(e, t) {
		var n = this._, r = b(e + "", n), i, a = -1, o = r.length;
		if (arguments.length < 2) {
			for (; ++a < o;) if ((i = (e = r[a]).type) && (i = x(n[i], e.name))) return i;
		} else {
			if (t != null && typeof t != "function") throw Error("invalid callback: " + t);
			for (; ++a < o;) if (i = (e = r[a]).type) n[i] = S(n[i], e.name, t);
			else if (t == null) for (i in n) n[i] = S(n[i], e.name, null);
			return this;
		}
	},
	copy: function() {
		var e = {}, t = this._;
		for (var n in t) e[n] = t[n].slice();
		return new y(e);
	},
	call: function(e, t) {
		if ((i = arguments.length - 2) > 0) for (var n = Array(i), r = 0, i, a; r < i; ++r) n[r] = arguments[r + 2];
		if (!this._.hasOwnProperty(e)) throw Error("unknown type: " + e);
		for (a = this._[e], r = 0, i = a.length; r < i; ++r) a[r].value.apply(t, n);
	},
	apply: function(e, t, n) {
		if (!this._.hasOwnProperty(e)) throw Error("unknown type: " + e);
		for (var r = this._[e], i = 0, a = r.length; i < a; ++i) r[i].value.apply(t, n);
	}
};
function x(e, t) {
	for (var n = 0, r = e.length, i; n < r; ++n) if ((i = e[n]).name === t) return i.value;
}
function S(e, t, n) {
	for (var r = 0, i = e.length; r < i; ++r) if (e[r].name === t) {
		e[r] = _, e = e.slice(0, r).concat(e.slice(r + 1));
		break;
	}
	return n != null && e.push({
		name: t,
		value: n
	}), e;
}
// node_modules/d3-timer/dist/d3-timer.mjs
var C = 0, w = 0, T = 0, E = 1e3, D, O, k = 0, A = 0, j = 0, M = typeof performance == "object" && performance.now ? performance : Date, N = typeof window == "object" && window.requestAnimationFrame ? window.requestAnimationFrame.bind(window) : function(e) {
	setTimeout(e, 17);
};
function P() {
	return A ||= (N(F), M.now() + j);
}
function F() {
	A = 0;
}
function I() {
	this._call = this._time = this._next = null;
}
I.prototype = L.prototype = {
	constructor: I,
	restart: function(e, t, n) {
		if (typeof e != "function") throw TypeError("callback is not a function");
		n = (n == null ? P() : +n) + (t == null ? 0 : +t), !this._next && O !== this && (O ? O._next = this : D = this, O = this), this._call = e, this._time = n, H();
	},
	stop: function() {
		this._call && (this._call = null, this._time = 1e400, H());
	}
};
function L(e, t, n) {
	var r = new I();
	return r.restart(e, t, n), r;
}
function R() {
	P(), ++C;
	for (var e = D, t; e;) (t = A - e._time) >= 0 && e._call.call(void 0, t), e = e._next;
	--C;
}
function z() {
	A = (k = M.now()) + j, C = w = 0;
	try {
		R();
	} finally {
		C = 0, V(), A = 0;
	}
}
function B() {
	var e = M.now(), t = e - k;
	t > E && (j -= t, k = e);
}
function V() {
	for (var e, t = D, n, r = 1e400; t;) t._call ? (r > t._time && (r = t._time), e = t, t = t._next) : (n = t._next, t._next = null, t = e ? e._next = n : D = n);
	O = e, H(r);
}
function H(e) {
	C || (w &&= clearTimeout(w), e - A > 24 ? (e < 1e400 && (w = setTimeout(z, Math.ceil(e - M.now() - j) + 1)), T &&= clearInterval(T)) : (T ||= (k = M.now(), setInterval(B, E)), C = 1, N(z)));
}
// node_modules/d3-force/src/lcg.js
var U = 1664525, W = 0x3c6ef35f, G = 4294967296;
// node_modules/d3-force/src/simulation.js
function K(e) {
	return e.x;
}
function q(e) {
	return e.y;
}
var J = 10, Y = Math.PI * (3 - Math.sqrt(5));
function X(e) {
	var t, n = 1, r = .001, i = 1 - r ** (1 / 300), a = 0, o = .6, s = /* @__PURE__ */ new Map(), c = L(d), l = v("tick", "end"), u = function() {
		let e = 1;
		return () => (e = (U * e + W) % G) / G;
	}();
	e ??= [];
	function d() {
		f(), l.call("tick", t), n < r && (c.stop(), l.call("end", t));
	}
	function f(r) {
		var c, l = e.length, u;
		r === void 0 && (r = 1);
		for (var d = 0; d < r; ++d) for (n += (a - n) * i, s.forEach(function(e) {
			e(n);
		}), c = 0; c < l; ++c) (u = e[c]).fx == null ? u.x += u.vx *= o : (u.x = u.fx, u.vx = 0), u.fy == null ? u.y += u.vy *= o : (u.y = u.fy, u.vy = 0);
		return t;
	}
	function p() {
		for (var t = 0, n = e.length, r; t < n; ++t) {
			if (r = e[t], r.index = t, r.fx != null && (r.x = r.fx), r.fy != null && (r.y = r.fy), isNaN(r.x) || isNaN(r.y)) {
				var i = J * Math.sqrt(.5 + t), a = t * Y;
				r.x = i * Math.cos(a), r.y = i * Math.sin(a);
			}
			(isNaN(r.vx) || isNaN(r.vy)) && (r.vx = r.vy = 0);
		}
	}
	function m(t) {
		return t.initialize && t.initialize(e, u), t;
	}
	return p(), t = {
		tick: f,
		restart: function() {
			return c.restart(d), t;
		},
		stop: function() {
			return c.stop(), t;
		},
		nodes: function(n) {
			return arguments.length ? (e = n, p(), s.forEach(m), t) : e;
		},
		alpha: function(e) {
			return arguments.length ? (n = +e, t) : n;
		},
		alphaMin: function(e) {
			return arguments.length ? (r = +e, t) : r;
		},
		alphaDecay: function(e) {
			return arguments.length ? (i = +e, t) : +i;
		},
		alphaTarget: function(e) {
			return arguments.length ? (a = +e, t) : a;
		},
		velocityDecay: function(e) {
			return arguments.length ? (o = 1 - e, t) : 1 - o;
		},
		randomSource: function(e) {
			return arguments.length ? (u = e, s.forEach(m), t) : u;
		},
		force: function(e, n) {
			return arguments.length > 1 ? (n == null ? s.delete(e) : s.set(e, m(n)), t) : s.get(e);
		},
		find: function(t, n, r) {
			var i = 0, a = e.length, o, s, c, l, u;
			for (r == null ? r = 1e400 : r *= r, i = 0; i < a; ++i) l = e[i], o = t - l.x, s = n - l.y, (c = o * o + s * s) < r && (u = l, r = c);
			return u;
		},
		on: function(e, n) {
			return arguments.length > 1 ? (l.on(e, n), t) : l.on(e);
		}
	};
}
// node_modules/d3-force/src/manyBody.js
function Z() {
	var e, t, n, r, i = l(-30), o, s = 1, c = 1e400, d = .81;
	function f(n) {
		var i, o = e.length, s = a(e, K, q).visitAfter(m);
		for (r = n, i = 0; i < o; ++i) t = e[i], s.visit(h);
	}
	function p() {
		if (e) {
			var t, n = e.length, r;
			for (o = Array(n), t = 0; t < n; ++t) r = e[t], o[r.index] = +i(r, t, e);
		}
	}
	function m(e) {
		var t = 0, n, r, i = 0, a, s, c;
		if (e.length) {
			for (a = s = c = 0; c < 4; ++c) (n = e[c]) && (r = Math.abs(n.value)) && (t += n.value, i += r, a += r * n.x, s += r * n.y);
			e.x = a / i, e.y = s / i;
		} else {
			n = e, n.x = n.data.x, n.y = n.data.y;
			do
				t += o[n.data.index];
			while (n = n.next);
		}
		e.value = t;
	}
	function h(e, i, a, l) {
		if (!e.value) return !0;
		var f = e.x - t.x, p = e.y - t.y, m = l - i, h = f * f + p * p;
		if (m * m / d < h) return h < c && (f === 0 && (f = u(n), h += f * f), p === 0 && (p = u(n), h += p * p), h < s && (h = Math.sqrt(s * h)), t.vx += f * e.value * r / h, t.vy += p * e.value * r / h), !0;
		if (!(e.length || h >= c)) {
			(e.data !== t || e.next) && (f === 0 && (f = u(n), h += f * f), p === 0 && (p = u(n), h += p * p), h < s && (h = Math.sqrt(s * h)));
			do
				e.data !== t && (m = o[e.data.index] * r / h, t.vx += f * m, t.vy += p * m);
			while (e = e.next);
		}
	}
	return f.initialize = function(t, r) {
		e = t, n = r, p();
	}, f.strength = function(e) {
		return arguments.length ? (i = typeof e == "function" ? e : l(+e), p(), f) : i;
	}, f.distanceMin = function(e) {
		return arguments.length ? (s = e * e, f) : Math.sqrt(s);
	}, f.distanceMax = function(e) {
		return arguments.length ? (c = e * e, f) : Math.sqrt(c);
	}, f.theta = function(e) {
		return arguments.length ? (d = e * e, f) : Math.sqrt(d);
	}, f;
}
// node_modules/d3-force/src/radial.js
function Q(e, t, n) {
	var r, i = l(.1), a, o;
	typeof e != "function" && (e = l(+e)), t ??= 0, n ??= 0;
	function s(e) {
		for (var i = 0, s = r.length; i < s; ++i) {
			var c = r[i], l = c.x - t || 1e-6, u = c.y - n || 1e-6, d = Math.sqrt(l * l + u * u), f = (o[i] - d) * a[i] * e / d;
			c.vx += l * f, c.vy += u * f;
		}
	}
	function c() {
		if (r) {
			var t, n = r.length;
			for (a = Array(n), o = Array(n), t = 0; t < n; ++t) o[t] = +e(r[t], t, r), a[t] = isNaN(o[t]) ? 0 : +i(r[t], t, r);
		}
	}
	return s.initialize = function(e) {
		r = e, c();
	}, s.strength = function(e) {
		return arguments.length ? (i = typeof e == "function" ? e : l(+e), c(), s) : i;
	}, s.radius = function(t) {
		return arguments.length ? (e = typeof t == "function" ? t : l(+t), c(), s) : e;
	}, s.x = function(e) {
		return arguments.length ? (t = +e, s) : t;
	}, s.y = function(e) {
		return arguments.length ? (n = +e, s) : n;
	}, s;
}
// node_modules/d3-force/src/x.js
function $(e) {
	var t = l(.1), n, r, i;
	typeof e != "function" && (e = l(e == null ? 0 : +e));
	function a(e) {
		for (var t = 0, a = n.length, o; t < a; ++t) o = n[t], o.vx += (i[t] - o.x) * r[t] * e;
	}
	function o() {
		if (n) {
			var a, o = n.length;
			for (r = Array(o), i = Array(o), a = 0; a < o; ++a) r[a] = isNaN(i[a] = +e(n[a], a, n)) ? 0 : +t(n[a], a, n);
		}
	}
	return a.initialize = function(e) {
		n = e, o();
	}, a.strength = function(e) {
		return arguments.length ? (t = typeof e == "function" ? e : l(+e), o(), a) : t;
	}, a.x = function(t) {
		return arguments.length ? (e = typeof t == "function" ? t : l(+t), o(), a) : e;
	}, a;
}
// node_modules/d3-force/src/y.js
function ee(e) {
	var t = l(.1), n, r, i;
	typeof e != "function" && (e = l(e == null ? 0 : +e));
	function a(e) {
		for (var t = 0, a = n.length, o; t < a; ++t) o = n[t], o.vy += (i[t] - o.y) * r[t] * e;
	}
	function o() {
		if (n) {
			var a, o = n.length;
			for (r = Array(o), i = Array(o), a = 0; a < o; ++a) r[a] = isNaN(i[a] = +e(n[a], a, n)) ? 0 : +t(n[a], a, n);
		}
	}
	return a.initialize = function(e) {
		n = e, o();
	}, a.strength = function(e) {
		return arguments.length ? (t = typeof e == "function" ? e : l(+e), o(), a) : t;
	}, a.y = function(t) {
		return arguments.length ? (e = typeof t == "function" ? t : l(+t), o(), a) : e;
	}, a;
}
export { e as forceCenter, p as forceCollide, g as forceLink, Z as forceManyBody, Q as forceRadial, X as forceSimulation, $ as forceX, ee as forceY };

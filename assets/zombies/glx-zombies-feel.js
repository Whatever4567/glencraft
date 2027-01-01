(function (W) {
'use strict';
// Glencraft Zombies feel + HUD layer (v1.2.410).
// Adds breach drama, combat feedback and the Clydebank gothic-industrial HUD on top of the live
// v2 engine without changing its rules. Runs inside the existing frame (dezign.renderHud hook):
// no new animation loops, pooled effects only, transform/opacity DOM writes only.
var D = W.document;
if (!D || W.__glxZombiesFeel) return;

var F = W.__glxZombiesFeel = {version: '1.0.0', stats: {frames: 0, ms: 0, max: 0}};
var TAU = Math.PI * 2;

// ------------------------------------------------------------------ styles
var CSS = [
// identity tokens
'#glx-zombies-root.gzf{--gzf-brass:#c9a25a;--gzf-brass2:#f1d79a;--gzf-iron:#15171b;--gzf-ember:#ff3b22;--gzf-bone:#efe3c8;--gzf-gold:#ffcf5a}',
'#glx-zombies-root.gzf .gz-shade{height:26%;background:linear-gradient(transparent,rgba(4,4,6,.5))}',
// ---------- left cluster: round tally + health + perks ----------
'html body.glx-zombies-active #glx-zombies-root.gzf .gz-left{left:max(10px,env(safe-area-inset-left))!important;top:118px!important;bottom:auto!important;display:flex!important;flex-direction:column!important;align-items:flex-start!important;gap:5px!important;zoom:1!important}',
'#glx-zombies-root.gzf .gz-roundrow{display:flex;flex-direction:row;align-items:center;gap:7px;order:1;flex:none}',
'html body.glx-zombies-active #glx-zombies-root.gzf .gz-left{flex-direction:row!important;flex-wrap:wrap!important;align-items:flex-start!important;width:250px}',
'#glx-zombies-root.gzf .gz-roundrow>.gz-round{display:none!important}',
'#glx-zombies-root.gzf .gzf-tally{flex:none;width:51px;height:38px;display:flex;align-items:center;color:#e8281a;transform:rotate(-3deg);filter:drop-shadow(0 1px 0 #1a0302) drop-shadow(0 0 5px rgba(255,60,30,.65))}',
'#glx-zombies-root.gzf .gzf-tally svg{height:100%;width:100%;max-width:120px;display:block;overflow:visible}',
'#glx-zombies-root.gzf .gzf-tally.gzf-ignite{animation:gzf-ignite 1.3s ease-out both}',
'#glx-zombies-root.gzf .gzf-tally text{font-family:GlenUncial,Georgia,serif;font-weight:700;fill:currentColor}',
'#glx-zombies-root.gzf .gz-round{height:40px;min-width:0;transform:rotate(-3deg);filter:drop-shadow(0 1px 0 #1a0302) drop-shadow(0 0 5px rgba(255,60,30,.6))}',
'#glx-zombies-root.gzf .gz-round svg{height:100%;width:auto;max-width:120px}',
'#glx-zombies-root.gzf .gz-chalk{stroke-width:7.5}',
'#glx-zombies-root.gzf .gz-round.gzf-ignite{animation:gzf-ignite 1.3s ease-out both}',
'@keyframes gzf-ignite{0%{opacity:0;transform:scale(1.7) rotate(-8deg);filter:drop-shadow(0 0 14px #ffd27a) brightness(2.4)}18%{opacity:1;transform:scale(.95) rotate(-3deg)}40%{transform:scale(1.08) rotate(-3deg);filter:drop-shadow(0 0 10px #ff7a2a) brightness(1.6)}100%{opacity:1;transform:scale(1) rotate(-3deg)}}',
'#glx-zombies-root.gzf .gz-survival{display:grid;grid-template-columns:auto auto;align-items:center;gap:2px 7px;padding:3px 8px 4px 7px;min-width:0;background:linear-gradient(90deg,rgba(10,11,14,.78),rgba(10,11,14,.42) 80%,transparent);border-left:2px solid var(--gzf-brass);clip-path:polygon(0 0,100% 0,calc(100% - 7px) 100%,0 100%)}',
'#glx-zombies-root.gzf .gz-roundlabel{font:700 8px/1 "Special Elite",Courier New,monospace;letter-spacing:.22em;color:#d9c7a4}',
'#glx-zombies-root.gzf .gz-remaining{font:600 9px/1 Oswald,"Arial Narrow",sans-serif;letter-spacing:.08em;margin:0;color:#cdbf9f}',
'#glx-zombies-root.gzf .gz-health{grid-column:1/-1;display:flex;align-items:center;gap:5px;margin:2px 0 0;font:700 10px/1 Oswald,"Arial Narrow",sans-serif;color:#f3e6cc}',
'#glx-zombies-root.gzf .gz-healthtrack{position:relative;width:84px;height:6px;background:rgba(8,6,6,.85);border:1px solid rgba(201,162,90,.75);overflow:hidden;box-shadow:inset 0 1px 2px #000}',
'#glx-zombies-root.gzf .gz-healthfill{position:absolute;left:0;top:0;bottom:0;width:100%;transform-origin:left center;background:linear-gradient(180deg,#ff6a55,#c4160f);z-index:2}',
'#glx-zombies-root.gzf .gzf-trail{position:absolute;left:0;top:0;bottom:0;width:100%;transform-origin:left center;background:linear-gradient(180deg,#fff4dc,#e9b98a);z-index:1;opacity:.9}',
'#glx-zombies-root.gzf .gz-health.gzf-iron .gz-healthtrack{border-color:#d7dde6;box-shadow:inset 0 1px 2px #000,0 0 6px rgba(170,200,230,.45)}',
'#glx-zombies-root.gzf .gz-health.gzf-iron .gz-healthfill{background:linear-gradient(180deg,#ffd9cf,#d8322a 45%,#8e1510)}',
'#glx-zombies-root.gzf .gz-health.gzf-regen .gz-healthtrack{box-shadow:inset 0 1px 2px #000,0 0 7px rgba(120,255,170,.75)}',
'#glx-zombies-root.gzf .gz-health.gzf-low span[data-gz="health"]{color:#ff6a55;animation:gzf-heart 1s ease-in-out infinite}',
'@keyframes gzf-heart{0%,100%{opacity:1}12%{opacity:.55}24%{opacity:1}36%{opacity:.6}}',
// perks
'#glx-zombies-root.gzf .gz-perks{order:2;display:flex!important;flex-wrap:nowrap;gap:4px;flex:none;max-width:none;padding:0 0 0 4px;min-height:0;align-self:center}',
'#glx-zombies-root.gzf .gz-perks:not(.gz-has){display:none!important}',
'#glx-zombies-root.gzf .gz-perk{width:30px;height:30px;filter:drop-shadow(0 2px 2px rgba(0,0,0,.9))}',
'#glx-zombies-root.gzf .gz-perk>svg{width:100%;height:100%;position:relative;margin:0}',
'#glx-zombies-root.gzf .gz-perk.gzf-slot{display:flex;opacity:.55}',
'#glx-zombies-root.gzf .gz-perk.gz-owned{display:flex}',
'#glx-zombies-root.gzf .gz-perk.gz-owned.gzf-pop{animation:gzf-perkpop .55s cubic-bezier(.2,1.4,.4,1) both}',
'@keyframes gzf-perkpop{0%{opacity:0;transform:scale(.2) rotate(-30deg)}60%{opacity:1;transform:scale(1.25) rotate(6deg)}100%{opacity:1;transform:scale(1) rotate(0)}}',
'#glx-zombies-root.gzf .gz-perk .gzf-sheen{position:absolute;inset:0;overflow:hidden;border-radius:50%;pointer-events:none}',
'#glx-zombies-root.gzf .gz-perk.gzf-pop .gzf-sheen::after{content:"";position:absolute;top:-20%;left:-60%;width:40%;height:140%;background:linear-gradient(100deg,transparent,rgba(255,255,255,.85),transparent);opacity:0;animation:gzf-sheen .6s ease-out .1s both}',
'@keyframes gzf-sheen{from{transform:translateX(0) skewX(-15deg);opacity:1}90%{opacity:1}to{transform:translateX(650%) skewX(-15deg);opacity:0}}',
// ---------- bottom centre: points + weapon ----------
'html body.glx-zombies-active #glx-zombies-root.gzf .gz-right{right:auto!important;left:50%!important;top:auto!important;bottom:max(6px,env(safe-area-inset-bottom))!important;transform:translateX(-50%)!important;width:auto!important;display:flex!important;flex-direction:row!important;align-items:stretch!important;justify-content:center!important;gap:0!important;zoom:1!important;filter:drop-shadow(0 3px 8px rgba(0,0,0,.6))}',
'#glx-zombies-root.gzf .gz-scorewrap{position:relative;width:auto!important;flex:none;display:flex}',
'#glx-zombies-root.gzf .gz-score{display:flex;align-items:center;gap:6px;padding:3px 12px 3px 7px!important;min-width:92px;background:linear-gradient(180deg,rgba(34,30,24,.92),rgba(12,11,10,.94))!important;border:1px solid rgba(201,162,90,.7)!important;border-right:0!important;border-bottom:2px solid #8d6a2e!important;clip-path:polygon(8px 0,100% 0,100% 100%,0 100%,0 8px);box-shadow:inset 0 1px 0 rgba(255,230,170,.18)!important}',
'#glx-zombies-root.gzf .gz-crest{width:22px;height:25px;flex-basis:22px}',
'#glx-zombies-root.gzf .gz-scoretext{display:flex;flex-direction:column;align-items:flex-start;line-height:1}',
'#glx-zombies-root.gzf .gz-player{display:none}',
'#glx-zombies-root.gzf .gz-scoretext::before{content:"POINTS";font:700 7px/1 "Special Elite",Courier New,monospace;letter-spacing:.24em;color:#b9a47c;margin-bottom:2px}',
'#glx-zombies-root.gzf .gz-points{font:700 24px/1 Oswald,"Arial Narrow",Impact,sans-serif!important;font-variant-numeric:tabular-nums;color:#ffd76a!important;letter-spacing:.02em;text-shadow:0 1px 0 #3a2406,0 0 8px rgba(255,190,60,.45)}',
'#glx-zombies-root.gzf .gz-points.gzf-tick{animation:gzf-tick .28s ease-out}',
'@keyframes gzf-tick{0%{transform:scale(1.18);color:#fff3c4}100%{transform:scale(1)}}',
'#glx-zombies-root.gzf .gz-weapon{position:relative;width:214px!important;flex:none!important;display:grid!important;grid-template-columns:1fr auto;align-items:center;gap:0 8px;padding:3px 10px 4px 10px!important;background:linear-gradient(180deg,rgba(26,28,33,.92),rgba(9,10,12,.95))!important;border:1px solid rgba(201,162,90,.7)!important;border-bottom:2px solid #8d6a2e!important;clip-path:polygon(0 0,calc(100% - 8px) 0,100% 8px,100% 100%,0 100%);box-shadow:inset 0 1px 0 rgba(255,230,170,.14)!important}',
'#glx-zombies-root.gzf .gz-weapontop{grid-column:1;min-height:0;display:flex;align-items:center;gap:5px}',
'#glx-zombies-root.gzf .gz-namegroup{display:flex;align-items:center;gap:5px;min-width:0;flex-wrap:nowrap!important}',
'#glx-zombies-root.gzf .gz-weaponname{font:700 11px/1.1 Oswald,"Arial Narrow",sans-serif;letter-spacing:.08em;text-transform:uppercase;color:#efe3c8;white-space:nowrap!important;overflow:hidden;text-overflow:ellipsis;max-width:118px}',
'#glx-zombies-root.gzf .gzf-mode{font:700 7px/1 Oswald,"Arial Narrow",sans-serif;letter-spacing:.14em;padding:2px 4px 1px;border:1px solid rgba(201,162,90,.6);color:#d9c7a4;background:rgba(0,0,0,.35)}',
'#glx-zombies-root.gzf .gz-weaponmain{grid-column:2;grid-row:1/3;margin:0!important;height:auto!important;display:flex;align-items:baseline}',
'#glx-zombies-root.gzf .gz-ammo{display:flex;align-items:baseline;gap:3px;font-variant-numeric:tabular-nums}',
'#glx-zombies-root.gzf .gz-clip{font:700 30px/1 Oswald,"Arial Narrow",Impact,sans-serif!important;color:#fff6e2;text-shadow:0 1px 0 #000}',
'#glx-zombies-root.gzf .gz-slash,#glx-zombies-root.gzf .gz-reserve{font:600 15px/1 Oswald,"Arial Narrow",sans-serif!important;color:#bcae90}',
'#glx-zombies-root.gzf .gz-low .gz-clip{color:#ffb13b}',
'#glx-zombies-root.gzf .gz-empty .gz-clip{color:#ff4a36;animation:gzf-heart .8s ease-in-out infinite}',
'#glx-zombies-root.gzf .gz-reloadtrack{visibility:visible!important;grid-column:1;height:4px!important;margin:3px 0 0!important;background:rgba(255,255,255,.08);position:relative;overflow:hidden;border:0}',
'#glx-zombies-root.gzf .gzf-mag{position:absolute;left:0;top:0;bottom:0;width:100%;transform-origin:left center;background:linear-gradient(90deg,#a8843f,#f1d79a)}',
'#glx-zombies-root.gzf .gz-low .gzf-mag{background:linear-gradient(90deg,#b86a12,#ffb13b)}',
'#glx-zombies-root.gzf .gz-reloadfill{position:absolute;left:0;top:0;bottom:0;width:100%;transform-origin:left center;background:repeating-linear-gradient(90deg,#7fe0ff 0 6px,#d8f6ff 6px 8px);opacity:0;z-index:2}',
'#glx-zombies-root.gzf .gz-reloading .gz-reloadfill{opacity:1}',
'#glx-zombies-root.gzf .gz-reloading .gzf-mag{opacity:.25}',
'#glx-zombies-root.gzf .gz-upgraded{border-color:#c58cff!important;box-shadow:inset 0 1px 0 rgba(230,200,255,.25),0 0 10px rgba(170,90,255,.45)!important}',
'#glx-zombies-root.gzf .gz-upgraded .gz-weaponname{color:#e3c4ff;text-shadow:0 0 8px rgba(190,120,255,.8)}',
'#glx-zombies-root.gzf .gz-pap{font-size:7px!important;padding:1px 3px!important;background:linear-gradient(180deg,#7b3fd1,#3d1a78);border:1px solid #d7b3ff;color:#fff}',
// score pops: world-anchored floating ticks
'#glx-zombies-root.gzf .gz-popups{display:none!important}',
'#gzfPops{position:absolute;inset:0;pointer-events:none;overflow:hidden}',
'.gzf-pop{position:absolute;left:0;top:0;font:700 15px/1 Oswald,"Arial Narrow",Impact,sans-serif;color:#ffe08a;text-shadow:0 1px 0 #2a1a04,0 0 6px rgba(0,0,0,.9);opacity:0;will-change:transform,opacity;white-space:nowrap}',
'.gzf-pop small{font:700 8px/1 "Special Elite",Courier New,monospace;letter-spacing:.16em;margin-left:3px;color:#ffd0c0}',
'.gzf-pop.gzf-head{color:#ff5a3c;font-size:17px}',
'.gzf-pop.gzf-kill{color:#fff1c2}',
'.gzf-pop.gzf-board{color:#d8f0a8}',
// hitmarkers
'#glx-zombies-root.gzf .gz-marker{width:34px;height:34px;margin:-17px 0 0 -17px}',
'#glx-zombies-root.gzf .gz-marker.gz-head{color:#ff3b2a;filter:drop-shadow(0 0 4px #ffb13b)}',
'#glx-zombies-root.gzf .gz-marker.gzf-kill{color:#ffd76a;filter:drop-shadow(0 0 5px #ff5a1a)}',
'#glx-zombies-root.gzf .gz-marker.gzf-kill-a{animation:gzf-killmark .34s ease-out both}',
'#glx-zombies-root.gzf .gz-marker.gzf-kill-b{animation:gzf-killmark2 .34s ease-out both}',
'@keyframes gzf-killmark{0%{opacity:1;transform:scale(1.6) rotate(0)}40%{opacity:1;transform:scale(1.05) rotate(45deg)}100%{opacity:0;transform:scale(1.3) rotate(45deg)}}',
'@keyframes gzf-killmark2{0%{opacity:1;transform:scale(1.6) rotate(0)}40%{opacity:1;transform:scale(1.05) rotate(45deg)}100%{opacity:0;transform:scale(1.3) rotate(45deg)}}',
// crosshair bloom
'#glx-zombies-root.gzf .gz-cross{--gzf-gap:0px}',
'#glx-zombies-root.gzf .gz-cross::before{left:10px;top:0;width:2px;height:22px;background:linear-gradient(to bottom,rgba(255,247,228,.92) 0 calc(7px - var(--gzf-gap)),transparent calc(7px - var(--gzf-gap)) calc(15px + var(--gzf-gap)),rgba(255,247,228,.92) calc(15px + var(--gzf-gap)));transform:translateY(0)}',
'#glx-zombies-root.gzf .gz-cross::after{top:10px;left:0;height:2px;width:22px;background:linear-gradient(to right,rgba(255,247,228,.92) 0 calc(7px - var(--gzf-gap)),transparent calc(7px - var(--gzf-gap)) calc(15px + var(--gzf-gap)),rgba(255,247,228,.92) calc(15px + var(--gzf-gap)))}',
'#glx-zombies-root.gzf .gz-cross::before{transform:scaleY(calc(1 + var(--gzf-bloom,0)))}',
'#glx-zombies-root.gzf .gz-cross::after{transform:scaleX(calc(1 + var(--gzf-bloom,0)))}',
'#glx-zombies-root.gzf .gz-cross.gzf-ads{opacity:.35}',
'#gzfReloadArc{position:absolute;left:50%;top:50%;width:46px;height:46px;margin:-23px 0 0 -23px;opacity:0;pointer-events:none;transition:opacity .12s}',
'#gzfReloadArc.on{opacity:1}',
'#gzfReloadArc circle{fill:none;stroke-width:3}',
// damage direction + survival feel
'#gzfDirs{position:absolute;inset:0;pointer-events:none}',
'.gzf-dir{position:absolute;left:50%;top:50%;width:300px;height:300px;margin:-150px 0 0 -150px;opacity:0;will-change:transform,opacity}',
'.gzf-dir i{position:absolute;left:50%;top:0;width:150px;height:46px;margin-left:-75px;background:radial-gradient(ellipse at 50% 0,rgba(255,40,20,.85),rgba(150,0,0,.35) 45%,transparent 72%);clip-path:polygon(0 0,100% 0,80% 100%,20% 100%)}',
'#glx-zombies-root.gzf .gz-damage{background:radial-gradient(ellipse at center,transparent 46%,rgba(110,0,0,.3) 70%,rgba(140,0,0,.8) 100%)}',
'#gzfHeart{position:absolute;inset:0;pointer-events:none;opacity:0;background:radial-gradient(ellipse at center,transparent 55%,rgba(120,0,0,.55) 100%)}',
'#gzfHeart.on{animation:gzf-heartpulse 1s ease-in-out infinite}',
'@keyframes gzf-heartpulse{0%,100%{opacity:.25}12%{opacity:.8}24%{opacity:.3}36%{opacity:.7}}',
'#gzfHeal{position:absolute;inset:0;pointer-events:none;opacity:0;background:radial-gradient(ellipse at center,transparent 62%,rgba(120,255,170,.22) 100%);transition:opacity .3s}',
'#gzfIron{position:absolute;inset:0;pointer-events:none;opacity:0;box-shadow:inset 0 0 0 2px rgba(200,215,235,.0),inset 0 0 26px rgba(170,200,235,.28);transition:opacity .4s}',
'#gzfNuke{position:absolute;inset:0;pointer-events:none;opacity:0;background:radial-gradient(circle,rgba(255,250,230,.95),rgba(255,220,150,.6) 60%,rgba(255,200,120,.2))}',
'#gzfNuke.on{animation:gzf-nuke 1.1s ease-out both}',
'@keyframes gzf-nuke{0%{opacity:0}8%{opacity:1}100%{opacity:0}}',
// power-up badges
'#glx-zombies-root.gzf .gz-top{top:max(6px,env(safe-area-inset-top))!important}',
'#glx-zombies-root.gzf .gz-powerups{display:flex;gap:6px;justify-content:center;margin-top:26px}',
'#glx-zombies-root.gzf .gz-power{position:relative;display:flex;align-items:center;gap:5px;padding:3px 8px 3px 4px!important;font:700 9px/1 Oswald,"Arial Narrow",sans-serif!important;letter-spacing:.12em;color:#f6ead0;background:linear-gradient(180deg,rgba(28,26,22,.9),rgba(8,8,9,.92));border:1px solid var(--pc,#c9a25a);clip-path:polygon(6px 0,100% 0,calc(100% - 6px) 100%,0 100%);box-shadow:0 0 8px color-mix(in srgb,var(--pc,#c9a25a) 50%,transparent)}',
'#glx-zombies-root.gzf .gz-power .gzf-pico{width:18px;height:18px;border-radius:50%;display:flex;align-items:center;justify-content:center;background:radial-gradient(circle,color-mix(in srgb,var(--pc,#c9a25a) 45%,#000),#080808);border:1px solid var(--pc,#c9a25a)}',
'#glx-zombies-root.gzf .gz-power .gzf-pico svg{width:13px;height:13px}',
'#glx-zombies-root.gzf .gz-power b{font:700 11px/1 Oswald,"Arial Narrow",sans-serif;color:var(--pc,#ffd76a);font-variant-numeric:tabular-nums}',
'#glx-zombies-root.gzf .gz-power.gzf-in{animation:gzf-badgein .4s cubic-bezier(.2,1.5,.4,1) both}',
'@keyframes gzf-badgein{from{opacity:0;transform:translateY(-10px) scale(.6)}to{opacity:1;transform:none}}',
// banners
'#clydeBanner{top:17%!important;font-family:GlenUncial,Georgia,serif!important}',
'#clydeBanner b{letter-spacing:.12em!important;color:#ff5a3a!important;text-shadow:0 2px 0 #1a0302,0 0 18px rgba(255,70,30,.75),0 0 40px rgba(120,0,0,.6)!important}',
'#clydeBanner span{font-family:"Special Elite",Courier New,monospace!important;color:#ecd9b4!important}',
'#glxV2Reward{top:30%!important;transform:translate(-50%,-50%)!important;padding:8px 26px 9px!important;background:linear-gradient(90deg,transparent,rgba(14,10,6,.92) 12%,rgba(14,10,6,.92) 88%,transparent)!important;border:0!important;border-top:1px solid #c9a25a!important;border-bottom:1px solid #c9a25a!important;border-radius:0!important;font-family:Oswald,"Arial Narrow",sans-serif!important;letter-spacing:.08em}',
'#glxV2Reward>div:first-child{font-family:GlenUncial,Georgia,serif!important;font-size:24px!important;color:#ffd76a!important;text-shadow:0 0 14px rgba(255,170,40,.7)}',
// prompts
'html body.glx-zombies-active #glx-zombies-root.gzf .gz-promptwrap{left:50%!important;top:calc(50% + 30px)!important;bottom:auto!important;max-width:min(380px,46vw)!important}',
'#glx-zombies-root.gzf .gz-prompt{min-height:30px!important;padding:3px 12px 3px 8px!important;gap:7px!important;font:700 12px/1.1 Oswald,"Arial Narrow",sans-serif!important;letter-spacing:.06em;color:#f6ead0;background:linear-gradient(180deg,rgba(26,24,20,.88),rgba(8,8,9,.9))!important;border:1px solid rgba(201,162,90,.75)!important;border-radius:999px!important;box-shadow:0 2px 10px rgba(0,0,0,.55),inset 0 1px 0 rgba(255,230,170,.15)!important}',
'#glx-zombies-root.gzf .gz-prompt .gz-key{border-radius:50%;min-width:21px!important;min-height:21px!important;border-bottom-width:1px;background:#1d1a15;border-color:#c9a25a;color:#ffe9b8}',
'#glx-zombies-root.gzf .gz-prompticon{display:flex!important;width:20px!important;height:20px!important;color:#e8cf94}',
'#glx-zombies-root.gzf .gz-prompticon svg{width:100%;height:100%}',
'#glx-zombies-root.gzf .gz-cost{margin-left:7px;color:#9dffb0;font-weight:700;text-shadow:0 0 6px rgba(80,255,120,.5)}',
'#glx-zombies-root.gzf .gz-prompt.gzf-short .gz-cost{color:#ff7a66;text-shadow:none}',
'#glx-zombies-root.gzf .gz-prompt.gzf-short{border-color:rgba(200,80,60,.7)!important}',
'#glx-zombies-root.gzf .gz-promptsub{font-size:9px!important;color:#c9b995}',
// touch controls: harmonise, keep sizes/positions
'html body.glx-zombies-active.glx-zombies-touch-visible #touch button.xb,html body.glx-zombies-active.glx-zombies-touch-visible #touch #bDown{background:radial-gradient(circle at 50% 30%,rgba(48,50,58,.62),rgba(10,11,14,.7))!important;border:1.5px solid rgba(201,162,90,.55)!important;color:#f1e4c8!important;box-shadow:inset 0 1px 0 rgba(255,230,170,.18),0 2px 6px rgba(0,0,0,.45)!important;text-shadow:0 1px 2px #000!important}',
'html body.glx-zombies-active.glx-zombies-touch-visible #touch button.xb:active,html body.glx-zombies-active.glx-zombies-touch-visible #touch #bDown:active{border-color:#ffd76a!important;box-shadow:inset 0 0 12px rgba(255,200,90,.45),0 0 10px rgba(255,190,70,.5)!important}',
'html body.glx-zombies-active.glx-zombies-touch-visible #touch #bMine.xb{border-color:rgba(255,90,60,.75)!important;background:radial-gradient(circle at 50% 30%,rgba(90,26,18,.66),rgba(16,8,8,.74))!important}',
'html body.glx-zombies-active.glx-zombies-touch-visible #touch #stickBase{background:radial-gradient(circle,rgba(12,13,16,.42),rgba(8,9,11,.6))!important;border:2px solid rgba(201,162,90,.5)!important}',
'html body.glx-zombies-active.glx-zombies-touch-visible #touch #knob{border:1.5px solid rgba(241,215,154,.6)!important;background:radial-gradient(circle at 40% 35%,rgba(90,92,100,.7),rgba(20,21,25,.8))!important}',
'#gzfSprint{position:fixed;z-index:2147483021;pointer-events:none;font:700 8px/1 Oswald,"Arial Narrow",sans-serif;letter-spacing:.18em;color:#1a1206;background:linear-gradient(180deg,#ffe29a,#e0a93a);padding:2px 6px 1px;border-radius:2px;opacity:0;transition:opacity .15s;box-shadow:0 0 8px rgba(255,190,60,.7)}',
'#gzfSprint.on{opacity:1}'
].join('\n');

function injectCss() {
  if (D.getElementById('gzf-css')) return;
  var s = D.createElement('style'); s.id = 'gzf-css'; s.textContent = CSS; D.head.appendChild(s);
}

// ------------------------------------------------------------------ perk seals
// Each seal: bevelled brass ring, dark enamel disc in the perk colourway, bespoke emblem.
function seal(id, col, dark, art) {
  return '<svg viewBox="0 0 48 48" aria-hidden="true"><defs>' +
    '<radialGradient id="gzfg' + id + '" cx="50%" cy="38%" r="62%"><stop offset="0" stop-color="' + col + '" stop-opacity=".55"/><stop offset=".7" stop-color="' + dark + '"/><stop offset="1" stop-color="#07070a"/></radialGradient>' +
    '<linearGradient id="gzfr' + id + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f6e2ad"/><stop offset=".5" stop-color="#b08a42"/><stop offset="1" stop-color="#5e471c"/></linearGradient></defs>' +
    '<circle cx="24" cy="24" r="22.5" fill="url(#gzfr' + id + ')"/>' +
    '<circle cx="24" cy="24" r="19.5" fill="#1a140c"/>' +
    '<circle cx="24" cy="24" r="18.2" fill="url(#gzfg' + id + ')" stroke="' + col + '" stroke-opacity=".55" stroke-width=".8"/>' +
    '<circle cx="24" cy="24" r="21" fill="none" stroke="#2a1f0c" stroke-opacity=".6" stroke-width=".6" stroke-dasharray="1.2 2.2"/>' +
    '<g>' + art + '</g></svg>';
}
var S_ = 'stroke-linejoin="round" stroke-linecap="round"';
var PERK_ART = {
  // Ironbark (Jugg): iron-banded oak shield with bark grain and a riveted boss.
  juggernaut: seal('ib', '#ff5148', '#4a0f0c',
    '<path d="M24 8.5 35.5 12v9.5c0 7.2-4.8 12.6-11.5 15.5C17.3 34.1 12.5 28.7 12.5 21.5V12Z" fill="#6b6f78" stroke="#d9dde4" stroke-width="1.2" ' + S_ + '/>' +
    '<path d="M24 11 33 13.6v7.8c0 5.8-3.7 10.2-9 12.7-5.3-2.5-9-6.9-9-12.7v-7.8Z" fill="#7a4a26"/>' +
    '<path d="M20 15c1.5 4-.8 7 .6 11M27.5 14.5c-1.4 4.5 1 7.5-.6 12M24 13v20" fill="none" stroke="#3e2210" stroke-width="1.1" ' + S_ + '/>' +
    '<path d="M13.5 19.5h21M14.5 26.5h19" stroke="#b9bec7" stroke-width="1.6"/>' +
    '<circle cx="24" cy="23" r="2.6" fill="#e3e7ee" stroke="#3a3d44" stroke-width=".8"/>'),
  // Second Wind: lungs of breath inside a rising ring arrow.
  quickrevive: seal('sw', '#62c9ff', '#0c2c44',
    '<path d="M23 13v9c0 3-1.5 4-3.5 4.5-3 .8-5.5 3.5-5.5 7 0 2.5 2 4 4.5 3.5 3-.6 4.5-3 4.5-6.5" fill="#bfe9ff" fill-opacity=".85" stroke="#e8f7ff" stroke-width="1" ' + S_ + '/>' +
    '<path d="M25 13v9c0 3 1.5 4 3.5 4.5 3 .8 5.5 3.5 5.5 7 0 2.5-2 4-4.5 3.5-3-.6-4.5-3-4.5-6.5" fill="#bfe9ff" fill-opacity=".85" stroke="#e8f7ff" stroke-width="1" ' + S_ + '/>' +
    '<path d="M24 9.5v6M21.5 12 24 9.5l2.5 2.5" fill="none" stroke="#ffffff" stroke-width="1.6" ' + S_ + '/>' +
    '<path d="M17 28.5h4M27 28.5h4" stroke="#3d8fc4" stroke-width="1"/>'),
  // Slick Hands: winged gauntlet gripping a spinning cog.
  sleight: seal('sh', '#55d98b', '#0d3522',
    '<circle cx="24" cy="24" r="7.5" fill="none" stroke="#d9ffe8" stroke-width="2"/>' +
    '<path d="M24 13.5v3M24 31.5v3M13.5 24h3M31.5 24h3M16.6 16.6l2.1 2.1M29.3 29.3l2.1 2.1M31.4 16.6l-2.1 2.1M18.7 29.3l-2.1 2.1" stroke="#d9ffe8" stroke-width="2" ' + S_ + '/>' +
    '<circle cx="24" cy="24" r="3" fill="#0d3522" stroke="#9ff0bf" stroke-width="1"/>' +
    '<path d="M9 20c3-1 5-3 6-6M39 28c-3 1-5 3-6 6" fill="none" stroke="#9ff0bf" stroke-width="1.4" ' + S_ + '/>'),
  // Hair Trigger: twin crossed rounds over a hair-thin trigger.
  doubletap: seal('ht', '#ffc94d', '#46330a',
    '<path d="M15 35 30 12l3.5 2.2L18.5 37Z" fill="#f3d27a" stroke="#5a3f0a" stroke-width=".8" ' + S_ + '/>' +
    '<path d="M33 35 18 12l-3.5 2.2L29.5 37Z" fill="#ffe7a3" stroke="#5a3f0a" stroke-width=".8" ' + S_ + '/>' +
    '<path d="M28.6 14.2 31.8 16M16.2 16 19.4 14.2" stroke="#c0392b" stroke-width="1.6"/>' +
    '<path d="M24 22.5v6" stroke="#fff6d8" stroke-width="1.2"/>'),
  // Highland Stride: winged boot over a heather ridge.
  highlandstride: seal('hs', '#ff9a3c', '#45230a',
    '<path d="M18 11h7l.5 12 7 3.5c1.8.9 2.5 2.2 2.5 4v2H15.5l1-13Z" fill="#8a4d22" stroke="#ffd2a3" stroke-width="1.1" ' + S_ + '/>' +
    '<path d="M15 32.5h20v3H15Z" fill="#2a1a10" stroke="#ffd2a3" stroke-width=".8"/>' +
    '<path d="M19.5 15h5M19.3 18.5h5" stroke="#ffd2a3" stroke-width="1"/>' +
    '<path d="M8 27c3-3 6-3 8-1M40 21c-3-3-6-3-8-1" fill="none" stroke="#ffd2a3" stroke-width="1.3" ' + S_ + '/>' +
    '<path d="M12 38.5 19 36l5 2 6-2.5 6 3" fill="none" stroke="#c9a25a" stroke-width="1.1" ' + S_ + '/>'),
  // Shockproof: riveted blast dome with a falling spark deflected.
  shockproof: seal('sp', '#c58cff', '#2a1248',
    '<path d="M11 31a13 13 0 0 1 26 0Z" fill="#6d3fb5" stroke="#ecd9ff" stroke-width="1.2" ' + S_ + '/>' +
    '<path d="M9 31h30v3H9Z" fill="#3a3d44" stroke="#ecd9ff" stroke-width=".8"/>' +
    '<path d="M26 8.5 21 17h4l-2.5 6" fill="none" stroke="#fff" stroke-width="1.6" ' + S_ + '/>' +
    '<path d="M15.5 25.5a9 9 0 0 1 5-5.5" fill="none" stroke="#ecd9ff" stroke-opacity=".8" stroke-width="1.2"/>' +
    '<circle cx="13" cy="32.5" r=".9" fill="#ecd9ff"/><circle cx="35" cy="32.5" r=".9" fill="#ecd9ff"/>'),
  // Packhorse: leather satchel with three cartridge loops.
  packhorse: seal('ph', '#9bc53d', '#26330c',
    '<path d="M13 19h22v16H13Z" fill="#7a5230" stroke="#e6f5b8" stroke-width="1.1" ' + S_ + '/>' +
    '<path d="M12 15.5h24V21c-6 3-18 3-24 0Z" fill="#5a3a20" stroke="#e6f5b8" stroke-width="1.1" ' + S_ + '/>' +
    '<path d="M19 12.5c0-2 10-2 10 0" fill="none" stroke="#e6f5b8" stroke-width="1.2"/>' +
    '<path d="M18 24v7M24 24v7M30 24v7" stroke="#f3e2a8" stroke-width="2.4" ' + S_ + '/>' +
    '<path d="M22.5 19.5h3v3h-3Z" fill="#c9a25a"/>'),
  // Quickdraw: iron sight ring with a snap-drawn revolver hammer.
  quickdraw: seal('qd', '#3fd6c8', '#08332f',
    '<circle cx="24" cy="24" r="10" fill="none" stroke="#d6fffa" stroke-width="1.6"/>' +
    '<path d="M24 10v5M24 33v5M10 24h5M33 24h5" stroke="#d6fffa" stroke-width="1.6" ' + S_ + '/>' +
    '<circle cx="24" cy="24" r="1.8" fill="#ff5a3c"/>' +
    '<path d="M14 12.5c3 1 4.5 2.5 5 5M34 35.5c-3-1-4.5-2.5-5-5" fill="none" stroke="#8ff0e6" stroke-width="1.2" ' + S_ + '/>'),
  // Bare Knuckle: clenched fist wrapped in tape, knuckle studs.
  bareknuckle: seal('bk', '#e07b5a', '#3f1a10',
    '<path d="M14 22v-3.5a2.5 2.5 0 0 1 5 0V17a2.5 2.5 0 0 1 5 0 2.5 2.5 0 0 1 5 0 2.5 2.5 0 0 1 5 0V27c0 5.5-3.5 9-9 9h-4c-4 0-7-3-7-7Z" fill="#c98a66" stroke="#ffe0cf" stroke-width="1.1" ' + S_ + '/>' +
    '<path d="M14 24.5c6 2 14 2 20 0M14.5 29c6 2 13.5 2 19.5 0" fill="none" stroke="#f3ead6" stroke-width="1.8"/>' +
    '<path d="M19 18.5v3M24 17v4.5M29 17v4.5" stroke="#7a3f28" stroke-width="1"/>'),
  // Hawkeye: hawk head in profile with a gold iris.
  hawkeye: seal('he', '#f2f2f2', '#2a2a2e',
    '<path d="M12 30c2-9 8-15 16-15 5 0 8 3 8 6l4 2.5-4.5 1.5c-.5 6-5 10.5-11.5 11l-3-3c-3.5 0-6.5-1-9-3Z" fill="#8d8f98" stroke="#ffffff" stroke-width="1" ' + S_ + '/>' +
    '<path d="M28 15c5 0 8 3 8 6l4 2.5-4.5 1.5" fill="#e0b95e" stroke="#5a3f0a" stroke-width=".6" ' + S_ + '/>' +
    '<circle cx="29.5" cy="20.5" r="3" fill="#ffc94d" stroke="#1a1206" stroke-width=".8"/><circle cx="29.8" cy="20.5" r="1.3" fill="#0a0a0a"/>' +
    '<path d="M14 27c3 1 6 1 9 0M16 31c3 1 6 1 8.5 0" fill="none" stroke="#4a4c55" stroke-width="1"/>'),
  // Static Flux: coil winding throwing a forked bolt.
  staticflux: seal('sf', '#5b8cff', '#0e1c48',
    '<path d="M13 31c0-3 22-3 22 0s-22 3-22 0Z" fill="none" stroke="#b9ccff" stroke-width="1.4"/>' +
    '<path d="M14 34.5c0-3 20-3 20 0" fill="none" stroke="#b9ccff" stroke-width="1.4"/>' +
    '<path d="M26.5 8.5 17 24h6l-2.5 9.5L32 19h-6.5l3-10.5Z" fill="#eaf0ff" stroke="#5b8cff" stroke-width=".8" ' + S_ + '/>'),
  // Frostweb: six-spoke frost web with ice crystals.
  frostweb: seal('fw', '#b4f1ff', '#0d3340',
    '<path d="M24 9v30M11 16.5l26 15M11 31.5l26-15" stroke="#e6fbff" stroke-width="1.1" ' + S_ + '/>' +
    '<path d="M24 15.5 31.4 19.7v8.6L24 32.5l-7.4-4.2v-8.6Z" fill="none" stroke="#b4f1ff" stroke-width="1"/>' +
    '<path d="M24 19.5 28 21.8v4.4L24 28.5l-4-2.3v-4.4Z" fill="#e6fbff" fill-opacity=".35" stroke="#e6fbff" stroke-width=".8"/>' +
    '<path d="M24 9v3M21.8 11.2 24 9l2.2 2.2M24 39v-3" stroke="#ffffff" stroke-width="1" ' + S_ + '/>'),
  // Everafter: phoenix rising from embers, wings spread.
  everafter: seal('ea', '#ff7bd5', '#45103a',
    '<path d="M24 36c-2-4-1.5-7.5 0-10 1.5 2.5 2 6 0 10Z" fill="#ffd27a"/>' +
    '<path d="M23 27c-4-1-8-4.5-10.5-10 4 1 6.5 2.5 8.5 4.5-.5-3-.2-5.5 1-8 1 3 3 5 5 6.5 2-1.5 3.5-3.5 4.5-6 1.2 4 .5 8-1.5 11.5" fill="#ff9adf" stroke="#ffe3f6" stroke-width=".9" ' + S_ + '/>' +
    '<path d="M24 20.5c-1.5 2-1.5 4.5 0 6.5 1.5-2 1.5-4.5 0-6.5Z" fill="#fff1c2"/>' +
    '<circle cx="24" cy="17.5" r="1.6" fill="#ffd27a"/>' +
    '<path d="M17 37.5h14" stroke="#ff7bd5" stroke-opacity=".7" stroke-width="1"/>')
};
var SLOT_SVG = '<svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="21" fill="rgba(10,10,12,.55)" stroke="#8d7a52" stroke-width="1.4" stroke-dasharray="3 3"/><path d="M24 16v16M16 24h16" stroke="#8d7a52" stroke-width="1.6" stroke-linecap="round"/></svg>';

var POWER_ART = {
  'INSTA-KILL': '<svg viewBox="0 0 24 24"><path d="M12 3c4.5 0 7.5 3 7.5 7.2 0 2.6-1.3 4.3-3 5.3V19h-9v-3.5c-1.7-1-3-2.7-3-5.3C4.5 6 7.5 3 12 3Z" fill="#ff6b58"/><circle cx="9.3" cy="11" r="1.8" fill="#1a0505"/><circle cx="14.7" cy="11" r="1.8" fill="#1a0505"/></svg>',
  'DOUBLE POINTS': '<svg viewBox="0 0 24 24"><circle cx="9" cy="12" r="6" fill="#ffda55" stroke="#6b4a08"/><circle cx="15" cy="12" r="6" fill="#ffe58e" stroke="#6b4a08"/><path d="M13 9.5h3M13 12h3M13 14.5h3" stroke="#6b4a08" stroke-width="1.2"/></svg>',
  'MAX AMMO': '<svg viewBox="0 0 24 24"><path d="M6 9h3v11H6ZM10.5 5h3v15h-3ZM15 9h3v11h-3Z" fill="#bce58b" stroke="#2c4412" stroke-width=".8"/></svg>',
  'NUKE': '<svg viewBox="0 0 24 24"><circle cx="12" cy="13" r="7.5" fill="#ffb347" stroke="#6b2a08"/><path d="M12 5.5V3.5" stroke="#ffe9b8" stroke-width="1.6" stroke-linecap="round"/><path d="M12 13 8.5 9.5M12 13l4.5-2M12 13l-1 5" stroke="#6b2a08" stroke-width="1.4" stroke-linecap="round"/></svg>',
  'CARPENTER': '<svg viewBox="0 0 24 24"><path d="M4 14 14 4l3 3-10 10Z" fill="#c9a25a"/><path d="M13 5.5 18.5 3 21 5.5 18.5 11Z" fill="#9aa3ad" stroke="#2a2d33"/></svg>'
};

// ------------------------------------------------------------------ helpers
function safe(fn) { try { return fn(); } catch (e) { F.lastError = String(e && e.stack || e); } }
function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
function el(tag, id, cls, html) { var e = D.createElement(tag); if (id) e.id = id; if (cls) e.className = cls; if (html) e.innerHTML = html; return e; }
function restart(node, a, b) { if (!node) return; node.classList.remove(a, b); void node.offsetWidth; node.classList.add(node.__gzfFlip ? b : a); node.__gzfFlip = !node.__gzfFlip; }

// tiny procedural stingers on the dedicated Zombies audio context (no new media downloads)
function audioCtx() {
  var t = W.__glxZombiesAudioTrack; if (!t || !t.contexts) return null;
  var found = null; t.contexts.forEach(function (c) { if (!found && c && c.state === 'running') found = c; });
  return found;
}
var noiseBuf = null;
function noise(ac) {
  if (noiseBuf && noiseBuf.sampleRate === ac.sampleRate) return noiseBuf;
  var b = ac.createBuffer(1, ac.sampleRate * .5 | 0, ac.sampleRate), d = b.getChannelData(0);
  for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  noiseBuf = b; return b;
}
function tone(kind, vol) {
  safe(function () {
    var ac = audioCtx(); if (!ac) return;
    var t = ac.currentTime, g = ac.createGain(), o;
    g.connect(ac.destination);
    if (kind === 'rip' || kind === 'slap' || kind === 'snap') {
      var s = ac.createBufferSource(); s.buffer = noise(ac);
      var f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = kind === 'slap' ? 900 : kind === 'snap' ? 1800 : 1200; f.Q.value = 1.2;
      s.connect(f); f.connect(g);
      g.gain.setValueAtTime(vol || .25, t); g.gain.exponentialRampToValueAtTime(.001, t + (kind === 'rip' ? .22 : .12));
      s.start(t); s.stop(t + .25);
      o = ac.createOscillator(); o.type = 'triangle'; o.frequency.setValueAtTime(kind === 'slap' ? 160 : 110, t); o.frequency.exponentialRampToValueAtTime(50, t + .12);
      var g2 = ac.createGain(); g2.gain.setValueAtTime((vol || .25) * .9, t); g2.gain.exponentialRampToValueAtTime(.001, t + .14);
      o.connect(g2); g2.connect(ac.destination); o.start(t); o.stop(t + .15);
    } else if (kind === 'thunder') {
      var s2 = ac.createBufferSource(); s2.buffer = noise(ac);
      var f2 = ac.createBiquadFilter(); f2.type = 'lowpass'; f2.frequency.setValueAtTime(900, t); f2.frequency.exponentialRampToValueAtTime(80, t + 1.4);
      s2.connect(f2); f2.connect(g); g.gain.setValueAtTime(.55, t); g.gain.exponentialRampToValueAtTime(.001, t + 1.5);
      s2.start(t); s2.stop(t + 1.5);
    } else if (kind === 'open') {
      o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(70, t); o.frequency.exponentialRampToValueAtTime(38, t + .7);
      var f3 = ac.createBiquadFilter(); f3.type = 'lowpass'; f3.frequency.value = 300;
      o.connect(f3); f3.connect(g); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.3, t + .08); g.gain.exponentialRampToValueAtTime(.001, t + .8);
      o.start(t); o.stop(t + .85);
    } else if (kind === 'round') {
      [196, 233, 294].forEach(function (hz, i) {
        var oo = ac.createOscillator(); oo.type = 'sine'; oo.frequency.value = hz;
        var gg = ac.createGain(); gg.gain.setValueAtTime(.0001, t); gg.gain.exponentialRampToValueAtTime(.12, t + .02 + i * .05); gg.gain.exponentialRampToValueAtTime(.001, t + 1.6);
        oo.connect(gg); gg.connect(ac.destination); oo.start(t + i * .05); oo.stop(t + 1.7);
      });
      g.disconnect();
    }
  });
}

// ------------------------------------------------------------------ DOM build
var ui = null;
function root() { return D.getElementById('glx-zombies-root'); }
function buildDom() {
  var r = root(); if (!r || r.__gzf) return !!r;
  r.__gzf = true; r.classList.add('gzf');
  injectCss();
  ui = {};
  ui.root = r;
  ui.dirs = el('div', 'gzfDirs');
  ui.dirPool = [];
  for (var i = 0; i < 4; i++) { var d = el('div', 'gzf-dir', null, '<i></i>'); ui.dirs.appendChild(d); ui.dirPool.push({el: d, t: 0, ang: 0}); }
  r.appendChild(ui.dirs);
  ui.heart = el('div', 'gzfHeart'); r.appendChild(ui.heart);
  ui.heal = el('div', 'gzfHeal'); r.appendChild(ui.heal);
  ui.iron = el('div', 'gzfIron'); r.appendChild(ui.iron);
  ui.nuke = el('div', 'gzfNuke'); r.appendChild(ui.nuke);
  ui.pops = el('div', 'gzfPops'); r.appendChild(ui.pops);
  ui.popPool = [];
  for (i = 0; i < 12; i++) { var p = el('div', 'gzf-pop'); ui.pops.appendChild(p); ui.popPool.push({el: p, t: 0, life: 0, x: 0, y: 0, wx: 0, wy: 0, wz: 0, world: false, dx: 0}); }
  ui.arc = el('div', 'gzfReloadArc', null, '<svg viewBox="0 0 46 46"><circle cx="23" cy="23" r="19" stroke="rgba(0,0,0,.55)"/><circle cx="23" cy="23" r="19" stroke="#8fe6ff" stroke-linecap="round" transform="rotate(-90 23 23)" stroke-dasharray="119.4" stroke-dashoffset="119.4"/></svg>');
  r.appendChild(ui.arc);
  ui.arcFill = ui.arc.querySelectorAll('circle')[1];
  // health trail
  var track = r.querySelector('.gz-healthtrack');
  if (track) { ui.trail = el('span', null, 'gzf-trail'); track.insertBefore(ui.trail, track.firstChild); }
  ui.health = r.querySelector('.gz-health');
  // mag bar
  var rt = r.querySelector('.gz-reloadtrack');
  if (rt) { ui.mag = el('div', null, 'gzf-mag'); rt.insertBefore(ui.mag, rt.firstChild); }
  // fire-mode pill
  var ng = r.querySelector('.gz-namegroup');
  if (ng) { ui.mode = el('span', null, 'gzf-mode'); ui.mode.textContent = 'SEMI'; ng.appendChild(ui.mode); }
  // empty perk slots
  var perks = r.querySelector('[data-gz="perks"]');
  ui.perks = perks; ui.slots = [];
  if (perks) for (i = 0; i < 8; i++) { var s = el('div', null, 'gz-perk gzf-slot', SLOT_SVG); s.style.display = 'none'; perks.appendChild(s); ui.slots.push(s); }
  paintPerks();
  // power-up icons
  r.querySelectorAll('.gz-power').forEach(function (pw) {
    if (pw.querySelector('.gzf-pico')) return;
    var name = (pw.firstChild && pw.firstChild.textContent || '').trim();
    var ic = el('span', null, 'gzf-pico', POWER_ART[name] || '');
    pw.insertBefore(ic, pw.firstChild);
  });
  // sprint badge
  if (!D.getElementById('gzfSprint')) { ui.sprint = el('div', 'gzfSprint'); ui.sprint.textContent = 'SPRINT'; D.body.appendChild(ui.sprint); }
  else ui.sprint = D.getElementById('gzfSprint');
  ui.cross = r.querySelector('.gz-cross');
  ui.marker = r.querySelector('[data-gz="marker"]');
  ui.round = r.querySelector('.gz-roundrow > [data-gz="round"]') || r.querySelector('[data-gz="round"]');
  var row = r.querySelector('.gz-roundrow');
  if (row && !row.querySelector('.gzf-tally')) { ui.tally = el('div', null, 'gzf-tally'); row.insertBefore(ui.tally, row.firstChild); } else ui.tally = row && row.querySelector('.gzf-tally');
  ui.points = r.querySelector('[data-gz="points"]');
  hookUi();
  return true;
}

var TALLY = ['M16 8 12 28 15 47 13 69', 'M39 7 41 30 37 49 38 70', 'M62 10 65 31 62 50 64 68', 'M87 7 90 29 86 48 89 69'];
var ROMAN = [[10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']];
function roman(n) { var out = ''; for (var i = 0; i < ROMAN.length; i++) while (n >= ROMAN[i][0]) { out += ROMAN[i][1]; n -= ROMAN[i][0]; } return out; }
function tallyStroke(d) { return '<path d="' + d + '" fill="none" stroke="#3a0503" stroke-opacity=".7" stroke-width="11" stroke-linecap="round" transform="translate(1.5 2)"/><path class="gz-chalk" d="' + d + '"/><path class="gz-scratch" d="' + d + '"/>'; }
function drawTally(n) {
  if (!ui || !ui.tally || ui.tally.__n === n) return;
  ui.tally.__n = n;
  var markup, w;
  if (n <= 5) {
    w = 104; markup = '';
    for (var i = 0; i < Math.min(n, 4); i++) markup += tallyStroke(TALLY[i]);
    if (n >= 5) markup += tallyStroke('M4 56 106 18');
  } else {
    var txt = roman(Math.min(n, 399));
    w = Math.max(60, txt.length * 34 + 12);
    markup = '<text x="' + (w / 2) + '" y="60" text-anchor="middle" font-size="62" letter-spacing="2">' + txt + '</text>' +
      '<text x="' + (w / 2 + 1.5) + '" y="62" text-anchor="middle" font-size="62" letter-spacing="2" fill="#3a0503" fill-opacity=".55" style="fill:#3a0503;mix-blend-mode:multiply">' + txt + '</text>';
  }
  var tw = Math.min(120, Math.round(38 * w / 78));
  ui.tally.style.width = tw + 'px';
  ui.tally.innerHTML = '<svg width="' + tw + '" height="38" viewBox="0 -2 ' + (w + 4) + ' 82" preserveAspectRatio="xMidYMid meet" aria-hidden="true">' + markup + '</svg>';
  ui.tally.setAttribute('aria-label', 'Round ' + n);
}
F.drawTally = drawTally;

function paintPerks() {
  var r = root(); if (!r) return;
  r.querySelectorAll('.gz-perk[data-perk]').forEach(function (p) {
    var id = p.getAttribute('data-perk');
    if (p.__gzfArt === id && p.querySelector('.gzf-sheen')) return;
    var art = PERK_ART[id];
    if (!art) return;
    p.innerHTML = art + '<span class="gzf-sheen"></span>';
    p.__gzfArt = id;
  });
}

// ------------------------------------------------------------------ UI hooks
var lastHitHead = false, lastHitAt = -10, lastKillAt = -10, shownPoints = null, rollFrom = 0, rollTo = 0, rollT = 1;
function hookUi() {
  var U = W.__zombiesUI; if (!U || U.__gzfHooked) return;
  U.__gzfHooked = true;
  var oRound = U.setRound, oHit = U.triggerHitmarker, oPower = U.setPowerup, oPerks = U.setPerks, oPrompt = U.setPrompt;
  U.setRound = function (n, o) {
    var prev = U.__gzfRound; var res = oRound.apply(this, arguments);
    U.__gzfRound = n;
    if (ui && ui.tally) { drawTally(n); if (prev !== undefined && prev !== n) { restart(ui.tally, 'gzf-ignite', 'gzf-ignite'); tone('round'); } }
    return res;
  };
  U.triggerHitmarker = function (head) {
    lastHitHead = !!head; lastHitAt = now();
    var res = oHit.apply(this, arguments);
    if (ui && ui.marker) ui.marker.classList.remove('gzf-kill', 'gzf-kill-a', 'gzf-kill-b');
    return res;
  };
  U.setPowerup = function (type, secs) {
    var name = String(type || '').toUpperCase().replace(/_/g, ' ');
    var res = oPower.apply(this, arguments);
    if (ui && secs > 0) {
      var r = root();
      r.querySelectorAll('.gz-power').forEach(function (pw) { if ((pw.textContent || '').indexOf(name === 'INSTA KILL' ? 'INSTA-KILL' : name) >= 0) restart(pw, 'gzf-in', 'gzf-in'); });
    }
    return res;
  };
  U.setPerks = function (list) {
    var before = {};
    if (ui && ui.perks) ui.perks.querySelectorAll('.gz-perk.gz-owned').forEach(function (p) { before[p.getAttribute('data-perk')] = 1; });
    var res = oPerks.apply(this, arguments);
    paintPerks();
    if (ui && ui.perks) ui.perks.querySelectorAll('.gz-perk.gz-owned').forEach(function (p) { if (!before[p.getAttribute('data-perk')]) restart(p, 'gzf-pop', 'gzf-pop'); });
    syncSlots();
    return res;
  };
  U.setPrompt = function (c) {
    var res = oPrompt.apply(this, arguments);
    safe(function () {
      var pr = root().querySelector('.gz-prompt'); if (!pr) return;
      var cost = pr.querySelector('.gz-cost');
      if (cost) {
        var cm = /^\[Cost:\s*([0-9,]+)\]$/i.exec(String(cost.textContent).trim());
        if (cm) cost.textContent = cm[1];
      } var pts = W.__glxZombies && W.__glxZombies.context ? W.__glxZombies.context.game.points : 0;
      var n = cost ? parseInt(String(cost.textContent).replace(/[^0-9]/g, ''), 10) : NaN;
      pr.classList.toggle('gzf-short', isFinite(n) && n > pts);
    });
    return res;
  };
}
function syncSlots() {
  if (!ui || !ui.slots) return;
  var c = ctx(); var v2 = c && c.gameplay && c.gameplay.v2;
  var limit = v2 ? v2.perkLimit : 4;
  var owned = ui.perks ? ui.perks.querySelectorAll('.gz-perk.gz-owned').length : 0;
  for (var i = 0; i < ui.slots.length; i++) ui.slots[i].style.display = i < limit - owned ? 'flex' : 'none';
}

// ------------------------------------------------------------------ context
function ctx() { var z = W.__glxZombies; return z && z.active !== false && z.context && z.state === 'playing' ? z.context : (z && z.context && z.state === 'paused' ? z.context : null); }
function now() { return W.performance.now() / 1000; }

// ------------------------------------------------------------------ world FX pools
var W3 = null;
function setupWorld(c) {
  var T = c.THREE, v2 = c.gameplay && c.gameplay.v2; if (!T || !v2 || !v2.world) return;
  if (W3 && W3.session === v2) return;
  W3 = {session: v2, T: T, c: c};
  var grp = new T.Group(); grp.name = 'glx-zombies-feel'; c.scene.add(grp); W3.group = grp;
  // splinter pool (instanced)
  var N = 72;
  var sm = new T.MeshBasicMaterial({color: 0x8a6238});
  var im = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), sm, N);
  im.frustumCulled = false; im.instanceMatrix.setUsage(T.DynamicDrawUsage); grp.add(im);
  W3.spl = {mesh: im, n: N, next: 0, p: new Float32Array(N * 3), v: new Float32Array(N * 3), r: new Float32Array(N * 3), life: new Float32Array(N), max: new Float32Array(N)};
  W3.m4 = new T.Matrix4(); W3.q = new T.Quaternion(); W3.e = new T.Euler(); W3.pv = new T.Vector3(); W3.sv = new T.Vector3();
  hideAllSplinters();
  // breach eyes + mist: one pair of glowing eyes and a mist plane per breach
  W3.breaches = [];
  var eyeMat = new T.SpriteMaterial({map: eyeTexture(T), color: 0xffc040, transparent: true, depthWrite: false, blending: T.AdditiveBlending, opacity: 0});
  var mistMat = new T.MeshBasicMaterial({map: mistTexture(T), color: 0x1a0a0a, transparent: true, depthWrite: false, opacity: 0, side: T.DoubleSide});
  var dustMat = new T.PointsMaterial({map: dotTexture(T), color: 0xd8b48a, size: .07, transparent: true, opacity: .55, depthWrite: false});
  v2.world.barrierList.forEach(function (b) {
    var d = b.data;
    var eyes = new T.Sprite(eyeMat.clone()); eyes.scale.set(.62, .3, 1); eyes.visible = false;
    eyes.position.set(d.x + d.nx * .35, d.y + 2.25, d.z + d.nz * .35); eyes.scale.set(.8, .38, 1); grp.add(eyes);
    var mist = new T.Mesh(new T.PlaneGeometry(d.width + .4, 2.8), mistMat.clone());
    mist.position.set(d.x - d.nx * .08, d.y + 1.45, d.z - d.nz * .08); mist.rotation.y = Math.atan2(-d.nx, -d.nz); grp.add(mist);
    var DN = 14, pos = new Float32Array(DN * 3), seed = [];
    for (var i = 0; i < DN; i++) { seed.push(Math.random(), Math.random(), Math.random()); }
    var g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3));
    var dust = new T.Points(g, dustMat); dust.frustumCulled = false; grp.add(dust);
    // plank rest transforms for wobble
    var rest = b.planks.map(function (p) { return {rz: p.rotation.z, px: p.position.x, py: p.position.y}; });
    W3.breaches.push({b: b, eyes: eyes, mist: mist, dust: dust, seed: seed, rest: rest, active: 0, ripPrev: 0, shake: 0, boards: b.boards});
  });
  // dog strike: spark lines + scorch
  W3.sparks = [];
  var sparkMat = new T.LineBasicMaterial({color: 0xdff0ff, transparent: true, opacity: .95, blending: T.AdditiveBlending, depthWrite: false});
  for (var k = 0; k < 3; k++) {
    var sg = new T.BufferGeometry(); sg.setAttribute('position', new T.BufferAttribute(new Float32Array(8 * 2 * 3), 3));
    var sl = new T.LineSegments(sg, sparkMat.clone()); sl.frustumCulled = false; sl.visible = false; grp.add(sl);
    W3.sparks.push({line: sl, life: 0});
  }
  W3.scorch = [];
  var scorchMat = new T.MeshBasicMaterial({map: mistTexture(T), color: 0x0a0605, transparent: true, opacity: 0, depthWrite: false});
  for (k = 0; k < 4; k++) { var sc = new T.Mesh(new T.PlaneGeometry(2.2, 2.2), scorchMat.clone()); sc.rotation.x = -Math.PI / 2; sc.visible = false; grp.add(sc); W3.scorch.push({mesh: sc, life: 0}); }
  // muzzle flare sprite in view space
  var fl = new T.Sprite(new T.SpriteMaterial({map: flareTexture(T), color: 0xffd28a, transparent: true, depthWrite: false, blending: T.AdditiveBlending, opacity: 0}));
  fl.scale.set(.32, .32, 1); fl.visible = false; c.viewScene.add(fl); W3.flare = fl; W3.flareT = 0;
  // hit spark pool (world)
  W3.hits = [];
  var hitMat = new T.SpriteMaterial({map: flareTexture(T), color: 0xffe0a0, transparent: true, depthWrite: false, blending: T.AdditiveBlending});
  for (k = 0; k < 6; k++) { var hs = new T.Sprite(hitMat.clone()); hs.visible = false; grp.add(hs); W3.hits.push({sp: hs, life: 0, head: false}); }
  hookSession(c, v2);
  F.world = W3;
}
function hideAllSplinters() {
  var s = W3.spl; W3.sv.set(0, 0, 0); W3.pv.set(0, -999, 0); W3.q.identity();
  for (var i = 0; i < s.n; i++) { W3.m4.compose(W3.pv, W3.q, W3.sv); s.mesh.setMatrixAt(i, W3.m4); }
  s.mesh.instanceMatrix.needsUpdate = true;
}
function canvas(sz) { var cv = D.createElement('canvas'); cv.width = cv.height = sz; return cv; }
function eyeTexture(T) {
  var cv = canvas(64), x = cv.getContext('2d');
  [[20, 32], [44, 32]].forEach(function (p) {
    var g = x.createRadialGradient(p[0], p[1], 0, p[0], p[1], 12);
    g.addColorStop(0, 'rgba(255,255,220,1)'); g.addColorStop(.35, 'rgba(255,190,60,.95)'); g.addColorStop(1, 'rgba(255,80,0,0)');
    x.fillStyle = g; x.beginPath(); x.ellipse(p[0], p[1], 11, 7, 0, 0, TAU); x.fill();
  });
  var t = new T.CanvasTexture(cv); return t;
}
function mistTexture(T) {
  var cv = canvas(64), x = cv.getContext('2d');
  var g = x.createRadialGradient(32, 32, 2, 32, 32, 31);
  g.addColorStop(0, 'rgba(255,255,255,.9)'); g.addColorStop(.6, 'rgba(255,255,255,.35)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  return new T.CanvasTexture(cv);
}
function dotTexture(T) { return mistTexture(T); }
function flareTexture(T) {
  var cv = canvas(64), x = cv.getContext('2d');
  var g = x.createRadialGradient(32, 32, 0, 32, 32, 30);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.25, 'rgba(255,220,140,.9)'); g.addColorStop(1, 'rgba(255,120,20,0)');
  x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  x.globalCompositeOperation = 'lighter';
  x.fillStyle = 'rgba(255,230,170,.55)';
  x.beginPath(); x.moveTo(32, 0); x.lineTo(36, 32); x.lineTo(32, 64); x.lineTo(28, 32); x.fill();
  x.beginPath(); x.moveTo(0, 32); x.lineTo(32, 28); x.lineTo(64, 32); x.lineTo(32, 36); x.fill();
  return new T.CanvasTexture(cv);
}

function burst(x, y, z, nx, nz, count, power, up) {
  if (!W3) return;
  var s = W3.spl;
  for (var i = 0; i < count; i++) {
    var k = s.next; s.next = (s.next + 1) % s.n;
    s.p[k * 3] = x + (Math.random() - .5) * .8; s.p[k * 3 + 1] = y + (Math.random() - .5) * .6; s.p[k * 3 + 2] = z + (Math.random() - .5) * .8;
    var side = (Math.random() - .5) * 1.6;
    s.v[k * 3] = -nx * power * (.5 + Math.random()) - nz * side;
    s.v[k * 3 + 1] = up + Math.random() * 1.8;
    s.v[k * 3 + 2] = -nz * power * (.5 + Math.random()) + nx * side;
    s.r[k * 3] = Math.random() * TAU; s.r[k * 3 + 1] = Math.random() * TAU; s.r[k * 3 + 2] = Math.random() * TAU;
    s.life[k] = s.max[k] = .55 + Math.random() * .35;
  }
}
function updateSplinters(dt) {
  var s = W3.spl, any = false;
  for (var i = 0; i < s.n; i++) {
    if (s.life[i] <= 0) continue;
    any = true;
    s.life[i] -= dt;
    s.v[i * 3 + 1] -= 7.5 * dt;
    s.p[i * 3] += s.v[i * 3] * dt; s.p[i * 3 + 1] += s.v[i * 3 + 1] * dt; s.p[i * 3 + 2] += s.v[i * 3 + 2] * dt;
    s.r[i * 3] += dt * 9; s.r[i * 3 + 1] += dt * 6;
    var f = Math.max(0, s.life[i] / s.max[i]);
    if (s.life[i] <= 0) { W3.sv.set(0, 0, 0); W3.pv.set(0, -999, 0); }
    else { W3.pv.set(s.p[i * 3], s.p[i * 3 + 1], s.p[i * 3 + 2]); W3.sv.set(.16 * f + .04, .035, .03); }
    W3.e.set(s.r[i * 3], s.r[i * 3 + 1], s.r[i * 3 + 2]); W3.q.setFromEuler(W3.e);
    W3.m4.compose(W3.pv, W3.q, W3.sv); s.mesh.setMatrixAt(i, W3.m4);
  }
  if (any) s.mesh.instanceMatrix.needsUpdate = true;
}

function breachOf(id) { if (!W3) return null; for (var i = 0; i < W3.breaches.length; i++) if (W3.breaches[i].b.data.id === id) return W3.breaches[i]; return null; }

function hookSession(c, v2) {
  // board changes: tear vs rebuild (v2 calls its own setBoards directly, so listen to its events)
  function boardFx(id, torn) {
    var br = breachOf(id); if (!br) return;
    var d = br.b.data, n = br.b.boards;
    if (torn) {
      var yy = d.y + .35 + n * (2.0 / 6);
      burst(d.x - d.nx * .25, yy, d.z - d.nz * .25, d.nx, d.nz, n === 0 ? 14 : 8, 2.2, 1.2);
      br.shake = 1;
      tone(n === 0 ? 'snap' : 'rip', .28);
      if (n === 0) { tone('open', .3); br.opened = 1.2; }
      F.tears = (F.tears || 0) + 1;
    } else {
      br.slap = 1;
      burst(d.x - d.nx * .3, d.y + .35 + (n - 1) * (2.0 / 6), d.z - d.nz * .3, -d.nx, -d.nz, 3, .8, .6);
      tone('slap', .22);
      F.repairs = (F.repairs || 0) + 1;
    }
    br.boards = n;
  }
  // smarter breach choice: favour the breach nearest the player, but spread across breaches
  // with room in the queue, and give a little weight to variety so one hole never hogs a round.
  if (typeof v2.spawnSpot === 'function') {
    var RULES = W.__glxZombiesV2.data.RULES;
    v2.spawnSpot = function () {
      var G = v2.G || (c.gameplay && c.gameplay.G) || W3.G;
      var list = v2.world.barrierList, p = c.player.position, best = null, bs = -Infinity;
      var cands = W3.cands || (W3.cands = []); cands.length = 0;
      for (var i = 0; i < list.length; i++) {
        var b = list[i], d = b.data;
        if (G && G.unlocked && !G.unlocked[d.zone] && !v2.anyBarrier) continue;
        var q = 0, zs = v2 && v2.G && v2.G.zombies;
        if (zs) for (var j = 0; j < zs.length; j++) { var z = zs[j]; if (!z.dead && z.window === b && z.state === 'barrier') q++; }
        if (q >= RULES.barrier.queue) continue;
        var dist = Math.hypot(d.x - p.x, d.z - p.z) + Math.abs(d.y - p.y) * 2.5;
        cands.push({b: b, s: -dist * .11 - q * .55});
      }
      if (!cands.length) return null;
      // softmax-ish weighted pick among the candidates
      var top = -Infinity; cands.forEach(function (k) { if (k.s > top) top = k.s; });
      var sum = 0; cands.forEach(function (k) { k.w = Math.exp((k.s - top) * 1.4); sum += k.w; });
      var r = Math.random() * sum;
      for (i = 0; i < cands.length; i++) { r -= cands[i].w; if (r <= 0) return cands[i].b; }
      return cands[cands.length - 1].b;
    };
  }
  // dog lightning drama
  if (typeof v2.strike === 'function') {
    var ps = v2.strike;
    v2.strike = function (pos) {
      var r = ps.apply(this, arguments);
      safe(function () { dogStrike(pos); });
      return r;
    };
  }
  // events
  var api = c.api;
  W3.subs = [];
  W3.subs.push(api.on('v2:board', function (ev) { safe(function () { boardFx(ev.id, true); }); }));
  W3.subs.push(api.on('v2:repair', function (ev) { safe(function () { boardFx(ev.id, false); }); }));
  W3.subs.push(api.on('gun:fire', function (ev) { safe(function () { onFire(c, ev); }); }));
  W3.subs.push(api.on('gun:hit', function (ev) { safe(function () { onHit(c, ev); }); }));
  W3.subs.push(api.on('player:damage', function (ev) { safe(function () { onHurt(c, ev); }); }));
  W3.subs.push(api.on('v2:powerup', function (ev) { safe(function () { if (ev.type === 'nuke' && ui) restart(ui.nuke, 'on', 'on'); }); }));
  W3.subs.push(api.on('gun:reload', function () { W3.reloadStart = now(); }));
}

function dogStrike(pos) {
  if (!W3) return;
  var sp = null;
  for (var i = 0; i < W3.sparks.length; i++) if (W3.sparks[i].life <= 0) { sp = W3.sparks[i]; break; }
  if (!sp) sp = W3.sparks[0];
  var a = sp.line.geometry.attributes.position.array;
  for (var k = 0; k < 8; k++) {
    var ang = k / 8 * TAU + Math.random() * .5, r1 = .2 + Math.random() * .3, r2 = 1.1 + Math.random() * .9;
    a[k * 6] = pos.x + Math.cos(ang) * r1; a[k * 6 + 1] = pos.y + .1 + Math.random() * .3; a[k * 6 + 2] = pos.z + Math.sin(ang) * r1;
    a[k * 6 + 3] = pos.x + Math.cos(ang) * r2; a[k * 6 + 4] = pos.y + .6 + Math.random() * 1.4; a[k * 6 + 5] = pos.z + Math.sin(ang) * r2;
  }
  sp.line.geometry.attributes.position.needsUpdate = true; sp.line.visible = true; sp.life = .45;
  var sc = null;
  for (i = 0; i < W3.scorch.length; i++) if (W3.scorch[i].life <= 0) { sc = W3.scorch[i]; break; }
  if (!sc) sc = W3.scorch[0];
  sc.mesh.position.set(pos.x, pos.y + .03, pos.z); sc.mesh.visible = true; sc.life = 6;
  burst(pos.x, pos.y + .2, pos.z, 0, 1, 6, 1.2, 2.2);
  tone('thunder', .5);
  W3.dogFlash = .35;
  F.strikes = (F.strikes || 0) + 1;
}

// ------------------------------------------------------------------ combat feel
var kick = 0, kickV = 0, punch = 0, punchV = 0, bloom = 0, roll = 0;
function gunClass(c, id) {
  var v2 = c.gameplay && c.gameplay.v2, d = v2 && v2.guns && v2.guns.defs ? v2.guns.defs[id] : null;
  return d ? d.cls : (id === 212 ? 'pistol' : 'rifle');
}
var CLASS_KICK = {pistol: 1, revolver: 1.5, machinepistol: .7, smg: .65, ar: .9, rifle: 1, lmg: 1.05, shotgun: 2.1, sniper: 2.3, marksman: 1.5, crossbow: 1.2, wonder: 1.9};
function onFire(c, ev) {
  var cls = gunClass(c, ev.id != null ? ev.id : c.gunId), k = CLASS_KICK[cls] || 1;
  kickV += 9 * k; punchV += .9 * k; bloom = Math.min(1.4, bloom + .28 * k);
  roll = (Math.random() - .5) * .02 * k;
  if (W3 && W3.flare) {
    var vm = c.viewmodels[c.gunId], mz = vm && vm.model && vm.model.userData && vm.model.userData.muzzle;
    if (mz) { mz.getWorldPosition(W3.flare.position); W3.flare.visible = true; W3.flareT = .055; var s = .22 + .16 * k; W3.flare.scale.set(s, s, 1); W3.flare.material.rotation = Math.random() * TAU; W3.flare.material.color.setHex(cls === 'wonder' ? (ev.packed ? 0xff5a4a : 0x7dff9a) : 0xffd28a); }
  }
}
function onHit(c, ev) {
  if (!ev || !ev.entity) return;
  var e = ev.entity;
  e.__gzfStag = .18; e.__gzfHead = !!ev.headshot;
  var killed = e.dead || e.hp <= 0;
  if (W3 && ev.point) {
    var h = null;
    for (var i = 0; i < W3.hits.length; i++) if (W3.hits[i].life <= 0) { h = W3.hits[i]; break; }
    if (!h) h = W3.hits[0];
    h.sp.position.copy(ev.point); h.sp.visible = true; h.life = ev.headshot ? .22 : .12; h.head = !!ev.headshot;
    h.sp.material.color.setHex(ev.headshot ? 0xff6a3a : 0xffe0a0);
    var s = ev.headshot ? .55 : .28; h.sp.scale.set(s, s, 1);
  }
  var v2 = c.gameplay && c.gameplay.v2;
  var dbl = v2 && v2.G && v2.G.doubleTime > 0 ? 2 : 1;
  if (killed) {
    lastKillAt = now();
    pop(ev.headshot ? 100 * dbl + 10 * dbl : 60 * dbl + 10 * dbl, ev.headshot ? 'head' : 'kill', ev.headshot ? 'HEADSHOT' : '', ev.point);
    if (ui && ui.marker) { ui.marker.classList.add('gzf-kill'); restart(ui.marker, 'gzf-kill-a', 'gzf-kill-b'); }
  } else pop(10 * dbl, ev.headshot ? 'head' : '', '', ev.point);
}
function onHurt(c, ev) {
  if (!ui) return;
  // direction: nearest live zombie in front of / around the player
  var p = c.player, zs = v2 && v2.G && v2.G.zombies, best = null, bd = 9;
  if (zs) for (var i = 0; i < zs.length; i++) { var z = zs[i]; if (z.dead) continue; var dd = Math.hypot(z.root.position.x - p.position.x, z.root.position.z - p.position.z); if (dd < bd) { bd = dd; best = z; } }
  var ang = 0;
  if (best) { var wx = best.root.position.x - p.position.x, wz = best.root.position.z - p.position.z; ang = Math.atan2(wx, wz) - p.yaw + Math.PI; ang = -ang; }
  var slot = ui.dirPool[0];
  for (i = 0; i < ui.dirPool.length; i++) if (ui.dirPool[i].t <= 0) { slot = ui.dirPool[i]; break; }
  slot.t = .9; slot.ang = ang;
  ui.hurtAt = now();
}

// floating score ticks
var popIdx = 0;
function pop(n, kind, label, point) {
  if (!ui) return;
  var s = ui.popPool[popIdx]; popIdx = (popIdx + 1) % ui.popPool.length;
  n = Math.round(n);
  s.el.innerHTML = '+' + n + (label ? '<small>' + label + '</small>' : '');
  s.el.className = 'gzf-pop' + (kind ? ' gzf-' + kind : '');
  s.life = s.t = 1.0; s.dx = (Math.random() - .5) * 26;
  if (point) { s.world = true; s.wx = point.x; s.wy = point.y + .3; s.wz = point.z; }
  else { s.world = false; }
}
function popScreen(n, kind) {
  if (!ui || !ui.points) return;
  var r = ui.points.getBoundingClientRect();
  var s = ui.popPool[popIdx]; popIdx = (popIdx + 1) % ui.popPool.length;
  s.el.innerHTML = (n > 0 ? '+' : '') + Math.round(n);
  s.el.className = 'gzf-pop' + (kind ? ' gzf-' + kind : '');
  s.life = s.t = 1.0; s.world = false; s.x = r.left + r.width / 2; s.y = r.top - 6; s.dx = 0;
}

// ------------------------------------------------------------------ per-frame
var lastT = 0, lastPoints = null, lastHp = null, lastRound = null, projV = null, hudTick = 0;
function frame(c, dt) {
  if (!c || !c.gameplay) return;
  if (!buildDom()) return;
  var t = now();
  setupWorld(c);
  var gp = c.gameplay, v2 = gp.v2, p = c.player, ZS = v2 && v2.G ? v2.G.zombies : null;

  // --- combat springs
  kickV += (-kick * 140 - kickV * 16) * dt; kick += kickV * dt;
  punchV += (-punch * 120 - punchV * 15) * dt; punch += punchV * dt;
  bloom += (0 - bloom) * Math.min(1, dt * 6);
  var vm = c.viewmodels && c.viewmodels[c.gunId];
  var rig = vm && vm.model && vm.model.userData && vm.model.userData.rig;
  if (rig && Math.abs(kick) > .001) { rig.position.z += kick * .012; rig.rotation.x += kick * .05; rig.rotation.z += roll * kick; }
  if (Math.abs(punch) > .0005 && (!c.viewMode)) { c.camera.rotation.x += punch * .012; c.camera.rotation.z += roll * punch * .3; }

  // --- crosshair bloom
  if (ui.cross) {
    var spread = bloom + (p.sprinting ? .45 : 0) + (p.moving && !p.sprinting ? .15 : 0);
    var ads = c.aimBlend || 0; spread *= (1 - ads * .8);
    var b = spread.toFixed(2);
    if (ui.cross.__b !== b) { ui.cross.__b = b; ui.cross.style.setProperty('--gzf-bloom', b); }
    ui.cross.classList.toggle('gzf-ads', ads > .6);
  }
  // --- muzzle flare
  if (W3 && W3.flare) { if (W3.flareT > 0) { W3.flareT -= dt; W3.flare.material.opacity = Math.max(0, W3.flareT / .055); if (W3.flareT <= 0) W3.flare.visible = false; } }
  // --- hit sparks
  if (W3) for (var i = 0; i < W3.hits.length; i++) { var h = W3.hits[i]; if (h.life > 0) { h.life -= dt; h.sp.material.opacity = Math.max(0, h.life / (h.head ? .22 : .12)); if (h.life <= 0) h.sp.visible = false; } }

  // --- zombie stagger impulse
  var zs = ZS;
  if (zs) for (i = 0; i < zs.length; i++) {
    var z = zs[i];
    if (z.__gzfStag > 0 && z.root) {
      z.__gzfStag -= dt;
      var f = Math.max(0, z.__gzfStag / .18);
      z.root.rotation.x = -0.12 * f * (z.__gzfHead ? 1.8 : 1);
      if (z.__gzfStag <= 0) z.root.rotation.x = 0;
    }
    // climb-through arc + emerge from the dark
    if (z.state === 'cross' && z.root) {
      var u = clamp(z.cross || 0, 0, 1);
      z.root.position.y += Math.sin(u * Math.PI) * .28;
      if (u < .35) z.root.rotation.x = .35 * (1 - u / .35);
    }
  }

  // --- breaches: eyes, mist, dust, plank wobble
  if (W3 && W3.session === v2) {
    updateSplinters(dt);
    for (i = 0; i < W3.breaches.length; i++) {
      var br = W3.breaches[i], b = br.b, d = b.data, waiting = 0, leader = null;
      if (zs) for (var j = 0; j < zs.length; j++) { var zz = zs[j]; if (!zz.dead && zz.window === b && zz.state === 'barrier') { waiting++; if (!leader) leader = zz; } }
      var want = waiting > 0 ? 1 : 0;
      br.active += (want - br.active) * Math.min(1, dt * 3);
      // eyes glow in the dark recess; brighter while boards still hide the zombie
      var hidden = leader && (leader.v2hidden || b.boards > 0);
      var eo = br.active * (hidden ? .95 : .35) * (.8 + .2 * Math.sin(t * 5 + i));
      br.eyes.visible = eo > .02; br.eyes.material.opacity = eo;
      if (leader && leader.v2hidden) { br.eyes.position.set(leader.root.position.x - d.nx * .05, d.y + 2.2, leader.root.position.z - d.nz * .05); }
      else br.eyes.position.set(d.outside[0] - d.nx * .25, d.y + 2.25, d.outside[2] - d.nz * .25);
      br.mist.material.opacity = .25 + br.active * .45;
      br.mist.material.color.setHex(br.opened > 0 ? 0x3a0a06 : 0x140808);
      if (br.opened > 0) br.opened -= dt;
      // dust drift
      var arr = br.dust.geometry.attributes.position.array;
      for (var k = 0; k < br.seed.length / 3; k++) {
        var s0 = br.seed[k * 3], s1 = br.seed[k * 3 + 1], s2 = br.seed[k * 3 + 2];
        var ph = (t * (.12 + s2 * .1) + s1) % 1;
        arr[k * 3] = d.x - d.nx * (.1 + ph * .9) + (-d.nz) * (s0 - .5) * d.width;
        arr[k * 3 + 1] = d.y + .2 + ph * 2.2 + Math.sin(t + s0 * 9) * .05;
        arr[k * 3 + 2] = d.z - d.nz * (.1 + ph * .9) + d.nx * (s0 - .5) * d.width;
      }
      br.dust.geometry.attributes.position.needsUpdate = true;
      br.dust.material.opacity = .18 + br.active * .4;
      // plank wobble while being ripped, shake on tear, slap on repair
      var rip = leader && leader.rippingBoard ? (leader.rip || 0) : 0;
      if (br.shake > 0) br.shake = Math.max(0, br.shake - dt * 4);
      if (br.slap > 0) br.slap = Math.max(0, br.slap - dt * 5);
      var top = b.boards - 1;
      for (k = 0; k < b.planks.length; k++) {
        var pk = b.planks[k], rs = br.rest[k]; if (!rs) continue;
        if (k === top && (rip > 0 || br.shake > 0 || br.slap > 0)) {
          var wob = rip > 0 ? Math.sin(t * 38) * .035 * Math.min(1, rip * 2) : 0;
          pk.rotation.z = rs.rz + wob + Math.sin(t * 50) * .08 * br.shake;
          pk.position.x = rs.px + Math.sin(t * 44) * .03 * (br.shake + br.slap);
          pk.position.y = rs.py + (br.slap > 0 ? Math.sin(br.slap * Math.PI) * .06 : 0);
        } else if (pk.rotation.z !== rs.rz || pk.position.x !== rs.px) { pk.rotation.z = rs.rz; pk.position.x = rs.px; pk.position.y = rs.py; }
      }
    }
    for (i = 0; i < W3.sparks.length; i++) { var sp = W3.sparks[i]; if (sp.life > 0) { sp.life -= dt; sp.line.material.opacity = Math.max(0, sp.life / .45); sp.line.visible = sp.life > 0 && Math.sin(sp.life * 70) > -.4; } }
    for (i = 0; i < W3.scorch.length; i++) { var sc = W3.scorch[i]; if (sc.life > 0) { sc.life -= dt; sc.mesh.material.opacity = Math.min(.75, sc.life / 2); if (sc.life <= 0) sc.mesh.visible = false; } }
  }

  // --- HUD: points roll + delta pops
  var pts = c.game.points;
  if (lastPoints === null) lastPoints = pts;
  if (pts !== lastPoints) {
    var delta = pts - lastPoints;
    if (ui.points) restart(ui.points, 'gzf-tick', 'gzf-tick');
    if (delta > 0 && t - lastHitAt > .12 && t - lastKillAt > .12) popScreen(delta, delta === 10 ? 'board' : '');
    else if (delta < 0) popScreen(delta, '');
    lastPoints = pts;
  }

  // --- health trail, regen, low health, ironbark
  var hp = p.health, mx = Math.max(1, p.maxHealth), ratio = clamp(hp / mx, 0, 1);
  if (lastHp === null) { lastHp = hp; ui.trailV = ratio; }
  if (ui.trail) {
    if (hp < lastHp) ui.trailHold = t + .45;
    if (ui.trailV == null) ui.trailV = ratio;
    if (ratio >= ui.trailV) ui.trailV = ratio;
    else if (t > (ui.trailHold || 0)) ui.trailV += (ratio - ui.trailV) * Math.min(1, dt * 4);
    ui.trail.style.transform = 'scaleX(' + ui.trailV.toFixed(3) + ')';
  }
  var regen = hp > lastHp + .01 && hp < mx;
  var iron = !!(v2 && c.game.perks && c.game.perks.indexOf('ironbark') >= 0);
  if (ui.health) { ui.health.classList.toggle('gzf-regen', regen); ui.health.classList.toggle('gzf-low', ratio < .35); ui.health.classList.toggle('gzf-iron', iron); }
  ui.heart.classList.toggle('on', ratio < .35 && hp > 0);
  ui.heal.style.opacity = regen ? '.9' : '0';
  ui.iron.style.opacity = iron ? '1' : '0';
  lastHp = hp;

  // --- weapon readout: fire mode + mag bar + reload arc
  var w = c.weapons[c.gunId];
  if (w) {
    if (ui.mode) {
      var d = v2 && v2.guns && v2.guns.defs ? v2.guns.defs[c.gunId] : null;
      var mt = d ? (d.mode === 'burst' ? 'BURST' : d.mode === 'auto' ? 'AUTO' : 'SEMI') : (w.autoFire ? 'AUTO' : 'SEMI');
      if (ui.mode.textContent !== mt) ui.mode.textContent = mt;
    }
    if (ui.mag) { var mr = clamp(w.ammo / Math.max(1, w.capacity), 0, 1); ui.mag.style.transform = 'scaleX(' + mr.toFixed(3) + ')'; }
    var reloading = w.reloadLeft > 0;
    ui.arc.classList.toggle('on', reloading);
    if (reloading) { var prog = 1 - w.reloadLeft / Math.max(.01, w.reloadTotal); ui.arcFill.setAttribute('stroke-dashoffset', (119.4 * (1 - prog)).toFixed(1)); }
  }

  if (ui.tally && ui.round) { var rn = parseInt(ui.round.getAttribute('data-round') || '0', 10) || (c.game.round | 0); if (ui.tally.__n !== rn) drawTally(rn); }

  // --- perk slots
  if ((hudTick++ & 15) === 0) { syncSlots(); paintPerks(); }

  // --- damage direction indicators
  for (i = 0; i < ui.dirPool.length; i++) {
    var ds = ui.dirPool[i];
    if (ds.t > 0) { ds.t -= dt; ds.el.style.opacity = String(Math.max(0, ds.t / .9)); ds.el.style.transform = 'rotate(' + ds.ang.toFixed(3) + 'rad)'; }
    else if (ds.el.style.opacity !== '0') ds.el.style.opacity = '0';
  }

  // --- floating pops
  var cam = c.camera, T = c.THREE;
  if (!projV && T) projV = new T.Vector3();
  var vw = W.innerWidth, vh = W.innerHeight;
  for (i = 0; i < ui.popPool.length; i++) {
    var pp = ui.popPool[i];
    if (pp.t <= 0) continue;
    pp.t -= dt;
    var age = 1 - pp.t / pp.life;
    if (pp.world && projV) {
      projV.set(pp.wx, pp.wy, pp.wz).project(cam);
      if (projV.z > 1) { pp.el.style.opacity = '0'; continue; }
      pp.x = (projV.x * .5 + .5) * vw; pp.y = (-projV.y * .5 + .5) * vh;
    }
    var oy = -age * 34;
    pp.el.style.transform = 'translate(' + (pp.x + pp.dx * age).toFixed(1) + 'px,' + (pp.y + oy).toFixed(1) + 'px) translate(-50%,-50%) scale(' + (age < .15 ? (.7 + age * 3).toFixed(2) : '1') + ')';
    pp.el.style.opacity = String(age < .1 ? age * 10 : Math.max(0, 1 - (age - .55) / .45));
    if (pp.t <= 0) pp.el.style.opacity = '0';
  }

  // --- sprint badge on the left stick
  if (ui.sprint) {
    var on = !!(p.sprinting && c.input && c.input.autoSprint);
    if (ui.sprint.__on !== on) {
      ui.sprint.__on = on; ui.sprint.classList.toggle('on', on);
      if (on) { var sb = D.getElementById('stickBase'); if (sb) { var r = sb.getBoundingClientRect(); ui.sprint.style.left = (r.left + r.width / 2 - 20) + 'px'; ui.sprint.style.top = (r.top - 12) + 'px'; } }
    }
  }
}

// ------------------------------------------------------------------ install
function install() {
  var A = W.__glxZombies;
  if (!A || typeof A.getModule !== 'function') return false;
  var dz = A.getModule('dezign');
  if (!dz || typeof dz.renderHud !== 'function') return false;
  if (dz.__gzf) return true;
  var orig = dz.renderHud;
  dz.renderHud = function (c, dt) {
    var r = orig.apply(this, arguments);
    var t0 = W.performance.now();
    safe(function () { frame(c, Math.min(.05, dt || .016)); });
    var ms = W.performance.now() - t0; F.stats.frames++; F.stats.ms += ms; if (ms > F.stats.max) F.stats.max = ms;
    return r;
  };
  dz.__gzf = true;
  injectCss();
  return true;
}
if (!install()) {
  var tries = 0, iv = W.setInterval(function () { if (install() || ++tries > 200) W.clearInterval(iv); }, 50);
}
})(window);

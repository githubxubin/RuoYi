/**
 * 用户操作指引（登录后 6 步导览）
 * 全屏蒙层挖孔高亮 + 气泡播放，标记存 localStorage，顶部入口可随时重播。
 * 约束：只用 ES5 语法、零第三方依赖，仅使用已加载的 jQuery 与原生 DOM API。
 */

/** localStorage 键 */
var UG_STORAGE_KEY = "ruoyi.userGuide.state";

/** 标记取值枚举，空字符串表示未完成 */
var UG_STATE_VALUES = ["done", "skip", "mute"];

/** 蒙层/高亮框/气泡层级，须高于 layer（基址 19891014）与客服悬浮球（19891099） */
var UG_MASK_Z_INDEX = 19900000;
var UG_HOLE_Z_INDEX = 19900001;
var UG_TIP_Z_INDEX = 19900002;

/** 高亮框相对目标外扩的像素 */
var UG_HOLE_PAD = 6;

/** 气泡与高亮框的间距、气泡距视口边缘的留白 */
var UG_TIP_GAP = 14;
var UG_TIP_EDGE = 12;

/** 不自动播放的窄视口阈值，与 index.js 收起侧栏用的 769 同口径 */
var UG_AUTO_MIN_WIDTH = 769;

/** 既有 layer 弹层低于引导层级，会被蒙层压住，故自动播放前先让位 */
var UG_LAYER_SELECTOR = ".layui-layer";
var UG_LAYER_MAX_TRIES = 12;
var UG_LAYER_RETRY_INTERVAL = 500;

/** 导览步骤 */
var UG_STEPS = [
	{
		target: 'a.menuItem[href$="/system/main"]',
		title: "首页与工作台",
		text: "这里是工作台，登录后默认停留在此页。",
		placement: "right"
	},
	{
		target: "nav.navbar-static-side",
		title: "菜单导航",
		text: "左侧是功能菜单，点击一级菜单可展开子项，选中项会在右侧以页签打开。",
		placement: "right"
	},
	{
		target: "#noticeDropdown",
		title: "消息通知",
		text: "鼠标移到「消息」可查看公告列表，点开后可用“全部已读”一次清空。",
		placement: "bottom"
	},
	{
		target: ".navbar-right .user-menu",
		title: "个人中心",
		text: "右上角头像菜单可进入个人中心、修改密码、切换主题或退出登录。",
		placement: "bottom"
	},
	{
		target: "#csChatEntry",
		title: "在线客服",
		text: "右下角悬浮图标打开在线客服，使用中有问题可以随时咨询。",
		placement: "left"
	},
	{
		target: ".content-tabs",
		title: "页签与刷新",
		text: "打开的页面以页签保留，可左右切换、关闭或用“刷新”重载当前页。",
		placement: "bottom"
	}
];

/* 当前步下标，-1 表示未在播放 */
var ugStep = -1;

/* 存储不可用时降级为内存标记 */
var ugMemState = "";
var ugStorageBroken = false;

/* 自动播放的会话内一次性闸门与让位重试状态 */
var ugAutoStarted = false;
var ugLayerTries = 0;
var ugLayerTimer = 0;

/* 是否为枚举内的合法取值 */
function ugValidState(value) {
	return typeof value == "string" && UG_STATE_VALUES.indexOf(value) > -1;
}

/* 读标记，存储异常时返回内存标记 */
function ugReadState() {
	try {
		var value = window.localStorage.getItem(UG_STORAGE_KEY);
		ugStorageBroken = false;
		return ugValidState(value) ? value : "";
	} catch (e) {
		ugStorageBroken = true;
		return ugMemState;
	}
}

/* 写标记，存储异常时只留内存标记。禁用存储会让整页内联脚本先抛错，故此处只降级不猜测 */
function ugWriteState(state) {
	ugMemState = state;
	try {
		window.localStorage.setItem(UG_STORAGE_KEY, state);
		ugStorageBroken = false;
	} catch (e) {
		ugStorageBroken = true;
		ugLog("error", "localStorage 写入失败，本次仅在内存内记录标记：" + state);
	}
}

function ugLog(level, message) {
	var logger = window.console;
	if (logger && logger[level]) {
		logger[level]("[user-guide] " + message);
	}
}

/* 移动 UA（沿用项目口径 $.common.isMobile，与 index.js 收起侧栏同一判定）或窄视口时不自动播放 */
function ugIsMobile() {
	var mobile = typeof $.common != "undefined" && $.common.isMobile ? $.common.isMobile() : false;
	if (mobile) {
		return true;
	}
	var width = $(window).width();
	return width > 0 && width < UG_AUTO_MIN_WIDTH;
}

/* 创建（或复用）包裹层与其中的蒙层、高亮框、气泡 */
function ugEnsureNodes() {
	var $layer = $("#ugLayer");
	if (!$layer.length) {
		$("body").append(
			'<div id="ugLayer">'
			+ '<div id="ugMask" class="ug-mask"></div>'
			+ '<div id="ugHole" class="ug-hole"></div>'
			+ '<div id="ugTip" class="ug-tip">'
			+ 	'<div class="ug-tip__title"></div>'
			+ 	'<div class="ug-tip__text"></div>'
			+ 	'<div class="ug-tip__progress"></div>'
			+ 	'<div class="ug-tip__actions">'
			+ 		'<button type="button" class="ug-btn ug-btn__prev">上一步</button>'
			+ 		'<button type="button" class="ug-btn ug-btn--primary ug-btn__next">下一步</button>'
			+ 		'<span class="ug-tip__actions-end">'
			+ 			'<button type="button" class="ug-btn ug-btn--text ug-btn__skip">跳过</button>'
			+ 			'<button type="button" class="ug-btn ug-btn--text ug-btn__mute">不再提示</button>'
			+ 		'</span>'
			+ 	'</div>'
			+ '</div>'
			+ '</div>'
		);
		// 层级在本脚本落地，CSS 不重复设置，避免两处数值漂移；包裹层不建层叠上下文
		$("#ugMask").css("z-index", UG_MASK_Z_INDEX);
		$("#ugHole").css("z-index", UG_HOLE_Z_INDEX);
		$("#ugTip").css("z-index", UG_TIP_Z_INDEX);
		ugBindNodes();
	}
	return { mask: $("#ugMask"), hole: $("#ugHole"), tip: $("#ugTip") };
}

/* 按钮动作：跳过与 Esc 等价，均写 skip */
function ugBindNodes() {
	var $tip = $("#ugTip");
	$tip.find(".ug-btn__prev").on("click", function () {
		ugGo(ugStep - 1);
	});
	$tip.find(".ug-btn__next").on("click", function () {
		if (ugStep == UG_STEPS.length - 1) {
			ugFinish("done");
		} else {
			ugGo(ugStep + 1);
		}
	});
	$tip.find(".ug-btn__skip").on("click", function () {
		ugFinish("skip");
	});
	$tip.find(".ug-btn__mute").on("click", function () {
		ugFinish("mute");
	});
}

/*
 * Esc、视口变化与侧栏折叠。命名空间统一 .userGuide，close() 会解绑，故每次播放重新绑定；
 * 只挂自己的命名空间、不拦截事件传播，避免干扰 index.js 在 window 上的退出全屏监听。
 */
function ugBindGlobal() {
	$(document).off("keydown.userGuide").on("keydown.userGuide", function (e) {
		if (e.keyCode == 27 && ugStep > -1) {
			ugFinish("skip");
		}
	});
	// 折叠侧栏只切 body 类再走 fadeIn（index.js:20-27、:110-116），既不触发 resize 也不触发 scroll
	$(document).off("click.userGuide").on("click.userGuide", ".navbar-minimalize", function () {
		if (ugStep > -1) {
			ugLocate();
		}
	});
	$(window).off("resize.userGuide scroll.userGuide").on("resize.userGuide scroll.userGuide", function () {
		if (ugStep > -1) {
			ugLocate();
		}
	});
}

/* 渲染当前步文案、进度与按钮态，并定位高亮 */
function ugRender() {
	var step = UG_STEPS[ugStep];
	var nodes = ugEnsureNodes();
	nodes.tip.find(".ug-tip__title").text(step.title);
	nodes.tip.find(".ug-tip__text").text(step.text);
	nodes.tip.find(".ug-tip__progress").text((ugStep + 1) + "/" + UG_STEPS.length);
	nodes.tip.find(".ug-btn__next").text(ugStep == UG_STEPS.length - 1 ? "完成" : "下一步");
	ugDisable(nodes.tip.find(".ug-btn__prev"), ugStep == 0);
	nodes.mask.show();
	ugLocate();
}

function ugDisable($btn, disabled) {
	if (disabled) {
		$btn.attr("disabled", "disabled").addClass("ug-btn--disabled");
	} else {
		$btn.removeAttr("disabled").removeClass("ug-btn--disabled");
	}
}

/*
 * 目标在视口中的矩形。隐藏元素 jQuery 只判存在性会给出 0 值坐标，
 * 因此必须同时过 is(visible) 与实测宽高，任一不成立即返回 null 走居中降级。
 */
function ugTargetRect(target) {
	var $target = $(target);
	if (!$target.length || !$target.is(":visible")) {
		return null;
	}
	var rect = null;
	try {
		rect = $target[0].getBoundingClientRect();
	} catch (e) {
		ugLog("warn", "读取目标位置失败：" + target);
		return null;
	}
	if (!rect || !(rect.width > 0) || !(rect.height > 0)) {
		return null;
	}
	return rect;
}

/* target 不可用时隐藏高亮框，气泡降级为屏幕居中 */
function ugLocate() {
	if (ugStep < 0) {
		return;
	}
	var step = UG_STEPS[ugStep];
	var nodes = ugEnsureNodes();
	var rect = ugTargetRect(step.target);
	if (!rect) {
		nodes.hole.hide();
		nodes.mask.addClass("ug-mask--dim");
		nodes.tip.css({ left: "", top: "" }).addClass("ug-tip--center").show();
		return;
	}

	var viewW = window.innerWidth || $(window).width();
	var viewH = window.innerHeight || $(window).height();
	// 外扩但不越出视口，否则贴边目标（侧栏、顶栏）的描边会被裁掉一半
	var left = Math.max(0, rect.left - UG_HOLE_PAD);
	var top = Math.max(0, rect.top - UG_HOLE_PAD);
	var width = Math.min(viewW, rect.left + rect.width + UG_HOLE_PAD) - left;
	var height = Math.min(viewH, rect.top + rect.height + UG_HOLE_PAD) - top;
	nodes.mask.removeClass("ug-mask--dim");
	nodes.hole.css({ left: left, top: top, width: width, height: height }).show();

	nodes.tip.removeClass("ug-tip--center").css({ left: 0, top: 0 }).show();
	var xy = ugTipXY(step.placement, left, top, width, height, nodes.tip.outerWidth(), nodes.tip.outerHeight(), viewW, viewH);
	nodes.tip.css({ left: xy.left, top: xy.top });
}

/* 按 placement 推算气泡位置，并夹在视口留白内 */
function ugTipXY(placement, left, top, width, height, tipW, tipH, viewW, viewH) {
	var x = left;
	var y = top;
	if (placement == "right") {
		x = left + width + UG_TIP_GAP;
	} else if (placement == "left") {
		x = left - tipW - UG_TIP_GAP;
	} else if (placement == "bottom") {
		y = top + height + UG_TIP_GAP;
	} else if (placement == "top") {
		y = top - tipH - UG_TIP_GAP;
	} else {
		return { left: left, top: top };
	}
	if (x + tipW > viewW - UG_TIP_EDGE) {
		x = viewW - UG_TIP_EDGE - tipW;
	}
	if (y + tipH > viewH - UG_TIP_EDGE) {
		y = viewH - UG_TIP_EDGE - tipH;
	}
	if (x < UG_TIP_EDGE) {
		x = UG_TIP_EDGE;
	}
	if (y < UG_TIP_EDGE) {
		y = UG_TIP_EDGE;
	}
	return { left: x, top: y };
}

function ugGo(index) {
	if (index < 0 || index > UG_STEPS.length - 1) {
		return;
	}
	ugStep = index;
	ugRender();
}

/* 注册顶部入口与 Esc 快捷键 */
function ugInit() {
	ugBindGlobal();
	$("#userGuideEntry").off("click.userGuideEntry").on("click.userGuideEntry", function () {
		ugPlay(0);
	});
}

/* 无标记且非窄屏/移动 UA 时自动播放，同一会话只尝试一次 */
function ugAuto() {
	if (ugAutoStarted) {
		return;
	}
	ugAutoStarted = true;
	ugAutoAttempt();
}

/* 有 layer 弹层时每 500ms 让位重试，12 次后放弃本次自动播放且不写任何标记 */
function ugAutoAttempt() {
	if (ugStep > -1 || ugIsMobile() || ugReadState() !== "") {
		return;
	}
	if ($(UG_LAYER_SELECTOR).length > 0) {
		if (ugLayerTries < UG_LAYER_MAX_TRIES) {
			ugLayerTries++;
			ugLayerTimer = window.setTimeout(ugAutoAttempt, UG_LAYER_RETRY_INTERVAL);
		} else {
			ugLog("warn", "既有弹层未关闭，放弃本次自动播放");
		}
		return;
	}
	ugPlay(0);
}

/* 取消待触发的让位重试。手动播放与关闭都要取消，否则 500ms 后引导会自己弹出来 */
function ugCancelLayerRetry() {
	if (ugLayerTimer) {
		window.clearTimeout(ugLayerTimer);
		ugLayerTimer = 0;
	}
}

function ugPlay(index) {
	ugCancelLayerRetry();
	var start = typeof index == "number" && !isNaN(index) ? index : 0;
	ugBindGlobal();
	ugGo(start < 0 ? 0 : (start > UG_STEPS.length - 1 ? UG_STEPS.length - 1 : start));
}

/* 写标记并关闭，mode 仅接受 done|skip|mute */
function ugFinish(mode) {
	if (ugValidState(mode)) {
		ugWriteState(mode);
	} else {
		ugLog("error", "非法的完成态，忽略写入：" + mode);
	}
	ugClose();
}

/* 只摘掉包裹层并复位状态，重复调用不报错；不动 body 内其他动态节点 */
function ugClose() {
	ugCancelLayerRetry();
	ugStep = -1;
	ugLayerTries = 0;
	$(document).off(".userGuide");
	$(window).off(".userGuide");
	$("#ugLayer").remove();
}

$.userGuide = {
	init: ugInit,
	auto: ugAuto,
	play: ugPlay,
	finish: ugFinish,
	close: ugClose,
	state: ugReadState
};

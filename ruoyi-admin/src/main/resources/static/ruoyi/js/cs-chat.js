/**
 * 在线客服面板脚本（system/cschat/chat.html 专用）
 * 会话标识存 localStorage，关掉面板再打开仍回到同一会话。
 */

/** localStorage 键 */
var CS_UUID_KEY = "csChatSessionUuid";

/** 单次输入上限，与服务端 deepseek.max-input-length 保持一致（服务端为准） */
var CS_MAX_LENGTH = 2000;

/** HTML 转义：& < > " ' / 全量替换，任何服务端/用户文本进 DOM 前必须过一遍 */
function escapeHtml(str) {
	if (str == null) {
		return "";
	}
	return String(str).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
		.replace(/"/g, "&quot;").replace(/'/g, "&#39;").replace(/\//g, "&#47;");
}

function csGetUuid() {
	var uuid = "";
	try {
		uuid = localStorage.getItem(CS_UUID_KEY) || "";
	} catch (e) { /* 隐私模式下 localStorage 不可用，本次会话内内存维持 */
	}
	if (!uuid && typeof csInitSessionUuid !== "undefined" && csInitSessionUuid) {
		uuid = csInitSessionUuid;
	}
	return uuid;
}

function csSetUuid(uuid) {
	if (!uuid) {
		return;
	}
	try {
		localStorage.setItem(CS_UUID_KEY, uuid);
	} catch (e) { /* ignore */
	}
}

/** 追加一条气泡，返回节点；内容一律 escapeHtml 后拼入，换行交给 CSS white-space:pre-wrap */
function csAppendMsg(opts) {
	var side = opts.mine ? " cs-mine" : "";
	var bubbleClass = "cs-bubble" + (opts.error ? " cs-error" : (opts.tip ? " cs-tip" : ""));
	var html = '<div class="cs-msg' + side + '"><div class="cs-msg-main">'
		+ (opts.name ? '<div class="cs-msg-name">' + escapeHtml(opts.name) + '</div>' : '')
		+ '<div class="' + bubbleClass + '"' + (opts.id ? ' id="' + opts.id + '"' : '') + '>' + escapeHtml(opts.content) + '</div>'
		+ '</div></div>';
	var $box = $("#csChatMessages");
	$box.append(html);
	$box.scrollTop($box[0].scrollHeight);
	// 无 id 时不能拼成 $("#")：jQuery 3.7.1 对空 id 选择器抛异常，会让后续语句（含事件绑定）全部中断
	return opts.id ? $("#" + opts.id) : $box.find(".cs-msg").last().find(".cs-bubble");
}

/** 发送中占位气泡 */
function csAppendTyping() {
	return csAppendMsg({ mine: false, tip: true, name: "在线客服", content: "客服正在回复…", id: "csTypingBubble" });
}

/** 载入历史消息（有会话标识时） */
function csLoadMessages() {
	var uuid = csGetUuid();
	if (!uuid) {
		csAppendMsg({ mine: false, tip: true, content: "您好，我是在线客服，请描述您要咨询的问题。" });
		return;
	}
	$.post(ctx + "system/cschat/messages", { sessionUuid: uuid }, function (result) {
		if (result.code == web_status.SUCCESS) {
			var list = result.data || [];
			if (list.length == 0) {
				csAppendMsg({ mine: false, tip: true, content: "您好，我是在线客服，请描述您要咨询的问题。" });
				return;
			}
			for (var i = 0; i < list.length; i++) {
				var m = list[i];
				if (m.status == "1") {
					csAppendMsg({ mine: false, error: true, name: "在线客服", content: m.errorMsg || "客服未能回复" });
				} else {
					csAppendMsg({ mine: m.role == 'user', name: m.role == 'user' ? "" : "在线客服", content: m.content });
				}
			}
		} else {
			// 会话不存在/无权访问：清掉本地标识，重新开始新会话
			try { localStorage.removeItem(CS_UUID_KEY); } catch (e) { /* ignore */ }
			csAppendMsg({ mine: false, tip: true, content: result.msg || "历史会话加载失败，请重新提问。" });
		}
	});
}

/** 发送咨询 */
function csSend() {
	var $content = $("#csChatContent");
	var content = $.trim($content.val());
	if (!content) {
		$.modal && $.modal.msgWarning("请输入咨询内容");
		return;
	}
	if (content.length > CS_MAX_LENGTH) {
		$.modal && $.modal.msgWarning("咨询内容过长，单次最多 " + CS_MAX_LENGTH + " 字");
		return;
	}
	var $send = $("#csChatSend");
	$send.prop("disabled", true);
	csAppendMsg({ mine: true, content: content });
	var $typing = csAppendTyping();
	$.post(ctx + "system/cschat/send", { sessionUuid: csGetUuid(), content: content }, function (result) {
		$typing.closest(".cs-msg").remove();
		$send.prop("disabled", false);
		if (result.code == web_status.SUCCESS && result.data) {
			csSetUuid(result.data.sessionUuid);
			csAppendMsg({ mine: false, name: "在线客服", content: result.data.replyContent });
			// 回复期间的 1~30 秒里用户可能已在输入下一个问题，内容变了就不能清空
			if ($content.val() == content) {
				$content.val("");
			}
			csUpdateCount();
		} else {
			// 业务失败：保留输入文本不清空（AC-04）
			if (result.data && result.data.sessionUuid) {
				csSetUuid(result.data.sessionUuid);
			}
			csAppendMsg({ mine: false, error: true, name: "在线客服", content: result.msg || "客服服务异常" });
		}
	}).fail(function () {
		$typing.closest(".cs-msg").remove();
		$send.prop("disabled", false);
		csAppendMsg({ mine: false, error: true, name: "在线客服", content: "网络异常，客服暂时无法回复，请稍后重试。" });
	});
}

function csUpdateCount() {
	var len = $("#csChatContent").val().length;
	$("#csChatCount").text(len + "/" + CS_MAX_LENGTH);
}

/** 查看历史：优先在框架页开 Tab，独立打开面板时退化为新窗口 */
function csOpenHistory() {
	// 必须用本页自己的 $.modal.openTab：common.js 的 createMenuItem 读 window.frameElement，
	// 走 top 版会在顶层窗口取到 null 抛异常，退化成新窗口
	try {
		if (window != top && $.modal && $.modal.openTab) {
			$.modal.openTab("我的客服会话", ctx + "system/cschat/history");
			return;
		}
	} catch (e) { /* 跨域或独立窗口 */ }
	window.open(ctx + "system/cschat/history");
}

$(function () {
	csLoadMessages();
	$("#csChatSend").on("click", csSend);
	$("#csChatContent").on("input", csUpdateCount);
	$("#csChatContent").on("keydown", function (e) {
		if (e.keyCode == 13 && !e.shiftKey && !e.ctrlKey) {
			e.preventDefault();
			csSend();
		}
	});
	csUpdateCount();
});

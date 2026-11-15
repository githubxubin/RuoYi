package com.ruoyi.system.service.impl;

import java.util.ArrayList;
import java.util.Date;
import java.util.List;
import java.util.UUID;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import com.ruoyi.common.exception.ServiceException;
import com.ruoyi.common.utils.StringUtils;
import com.ruoyi.system.config.DeepSeekProperties;
import com.ruoyi.system.domain.CsChatMessage;
import com.ruoyi.system.domain.CsChatSendResult;
import com.ruoyi.system.domain.CsChatSession;
import com.ruoyi.system.mapper.CsChatMessageMapper;
import com.ruoyi.system.mapper.CsChatSessionMapper;
import com.ruoyi.system.service.ICsChatService;
import com.ruoyi.system.service.client.DeepSeekClient;
import com.ruoyi.system.service.client.DeepSeekMessage;
import com.ruoyi.system.service.client.DeepSeekResult;

/**
 * 客服对话 服务层实现
 * 
 * @author ruoyi
 */
@Service
public class CsChatServiceImpl implements ICsChatService
{
    /** 受理前校验错误码 */
    private static final String DISABLED = "DISABLED";

    private static final String NO_KEY = "NO_KEY";

    private static final String EMPTY_INPUT = "EMPTY_INPUT";

    private static final String TOO_LONG = "TOO_LONG";

    /** 出站错误码前缀 */
    private static final String HTTP_PREFIX = "HTTP_";

    private static final String TIMEOUT = "TIMEOUT";

    private static final String PARSE = "PARSE";

    /** 消息角色与状态 */
    private static final String ROLE_USER = "user";

    private static final String ROLE_ASSISTANT = "assistant";

    private static final String STATUS_OK = "0";

    private static final String STATUS_FAIL = "1";

    /** 会话逻辑删除标志 */
    private static final String DEL_FLAG_DELETED = "2";

    /** 会话标题取首条提问的长度上限 */
    private static final int TITLE_MAX_LENGTH = 50;

    /** 失败原因落库长度上限 */
    private static final int ERROR_MSG_MAX_LENGTH = 500;

    @Autowired
    private CsChatSessionMapper sessionMapper;

    @Autowired
    private CsChatMessageMapper messageMapper;

    @Autowired
    private DeepSeekProperties properties;

    @Autowired
    private DeepSeekClient deepSeekClient;

    /**
     * 受理一次提问。
     * 有意不加 @Transactional：出站 HTTP 最长可达 timeoutMs，包在事务里会长时间占用数据库连接；
     * 且留痕要求失败行也必须落库，用户行与回复行两次独立 insert 正是期望语义。
     */
    @Override
    public CsChatSendResult send(String sessionUuid, String content, Long userId, String userName, String deptName,
        String ipAddr)
    {
        content = StringUtils.trim(content);
        if (!properties.isEnabled())
        {
            return fail(DISABLED, sessionUuid);
        }
        if (StringUtils.isBlank(properties.getApiKey()))
        {
            return fail(NO_KEY, sessionUuid);
        }
        if (StringUtils.isBlank(content))
        {
            return fail(EMPTY_INPUT, sessionUuid);
        }
        if (content.length() > properties.getMaxInputLength())
        {
            return fail(TOO_LONG, sessionUuid);
        }

        CsChatSession session = resolveSession(sessionUuid, userId, userName, deptName);

        List<CsChatMessage> recent = messageMapper.selectRecentMessages(session.getSessionId(),
            properties.getMaxHistory());

        List<DeepSeekMessage> messages = buildContext(recent, content);

        CsChatMessage userMessage = newMessage(session, ROLE_USER, userId, userName, ipAddr);
        userMessage.setContent(content);
        userMessage.setStatus(STATUS_OK);
        messageMapper.insertMessage(userMessage);

        DeepSeekResult result = deepSeekClient.chat(messages);

        CsChatMessage assistantMessage = newMessage(session, ROLE_ASSISTANT, userId, userName, ipAddr);
        if (result.isSuccess())
        {
            assistantMessage.setContent(result.getContent());
            assistantMessage.setStatus(STATUS_OK);
            assistantMessage.setModel(result.getModel());
            assistantMessage.setPromptTokens(result.getPromptTokens());
            assistantMessage.setCompletionTokens(result.getCompletionTokens());
            assistantMessage.setCostTime(result.getCostTime());
        }
        else
        {
            assistantMessage.setContent("");
            assistantMessage.setStatus(STATUS_FAIL);
            assistantMessage.setErrorMsg(StringUtils.substring(result.getErrorMessage(), 0, ERROR_MSG_MAX_LENGTH));
            assistantMessage.setModel(properties.getModel());
            assistantMessage.setCostTime(result.getCostTime());
        }
        messageMapper.insertMessage(assistantMessage);

        updateSession(session, content, userName);

        CsChatSendResult sendResult = new CsChatSendResult();
        sendResult.setSessionUuid(session.getSessionUuid());
        sendResult.setMessageId(assistantMessage.getMessageId());
        sendResult.setSuccess(result.isSuccess());
        if (result.isSuccess())
        {
            sendResult.setReplyContent(result.getContent());
            sendResult.setModel(result.getModel());
            sendResult.setCostTime(result.getCostTime());
            sendResult.setPromptTokens(result.getPromptTokens());
            sendResult.setCompletionTokens(result.getCompletionTokens());
        }
        else
        {
            sendResult.setErrorCode(result.getErrorCode());
            sendResult.setErrorMessage(toUserMessage(result.getErrorCode()));
        }
        return sendResult;
    }

    /**
     * 查询本人会话的消息明细
     */
    @Override
    public List<CsChatMessage> listMessages(String sessionUuid, Long userId)
    {
        CsChatSession session = sessionMapper.selectSessionByUuid(sessionUuid);
        if (StringUtils.isNull(session))
        {
            throw new ServiceException("会话不存在");
        }
        checkOwner(session, userId);
        CsChatMessage query = new CsChatMessage();
        query.setSessionId(session.getSessionId());
        return messageMapper.selectMessageList(query);
    }

    /**
     * 解析会话：命中则校验归属，未命中则以该标识为当前用户新建
     */
    private CsChatSession resolveSession(String sessionUuid, Long userId, String userName, String deptName)
    {
        if (StringUtils.isNotBlank(sessionUuid))
        {
            CsChatSession exist = sessionMapper.selectSessionByUuid(sessionUuid);
            if (StringUtils.isNotNull(exist))
            {
                checkOwner(exist, userId);
                if (!DEL_FLAG_DELETED.equals(exist.getDelFlag()))
                {
                    return exist;
                }
                // 已逻辑删除的会话不再续写，历史留痕保持不可变；换新 uuid 另开会话，避免撞 session_uuid 唯一键
                sessionUuid = null;
            }
        }
        CsChatSession session = new CsChatSession();
        session.setSessionUuid(StringUtils.isNotBlank(sessionUuid) ? sessionUuid : UUID.randomUUID().toString());
        session.setUserId(userId);
        session.setUserName(userName);
        session.setDeptName(deptName);
        session.setTitle("");
        session.setStatus(STATUS_OK);
        session.setMsgCount(0);
        session.setDelFlag(STATUS_OK);
        session.setCreateBy(userName);
        session.setCreateTime(new Date());
        sessionMapper.insertSession(session);
        return session;
    }

    private void checkOwner(CsChatSession session, Long userId)
    {
        if (StringUtils.isNull(session.getUserId()) || !session.getUserId().equals(userId))
        {
            throw new ServiceException("无权访问该会话");
        }
    }

    /**
     * 组上下文：人设 + 最近若干条成功历史（升序） + 本次提问；失败历史行不进入上下文
     */
    private List<DeepSeekMessage> buildContext(List<CsChatMessage> recent, String content)
    {
        List<DeepSeekMessage> messages = new ArrayList<>();
        messages.add(new DeepSeekMessage("system", properties.getSystemPrompt()));
        if (StringUtils.isNotEmpty(recent))
        {
            for (CsChatMessage message : recent)
            {
                if (STATUS_FAIL.equals(message.getStatus()))
                {
                    continue;
                }
                messages.add(new DeepSeekMessage(message.getRole(), message.getContent()));
            }
        }
        messages.add(new DeepSeekMessage(ROLE_USER, content));
        return messages;
    }

    private CsChatMessage newMessage(CsChatSession session, String role, Long userId, String userName, String ipAddr)
    {
        CsChatMessage message = new CsChatMessage();
        message.setSessionId(session.getSessionId());
        message.setSessionUuid(session.getSessionUuid());
        message.setUserId(userId);
        message.setUserName(userName);
        message.setRole(role);
        message.setIpAddr(ipAddr);
        message.setCreateBy(userName);
        message.setCreateTime(new Date());
        return message;
    }

    private void updateSession(CsChatSession session, String content, String userName)
    {
        CsChatSession update = new CsChatSession();
        update.setSessionId(session.getSessionId());
        int msgCount = StringUtils.isNull(session.getMsgCount()) ? 0 : session.getMsgCount().intValue();
        update.setMsgCount(msgCount + 2);
        update.setLastMessageTime(new Date());
        if (StringUtils.isBlank(session.getTitle()))
        {
            update.setTitle(content.length() > TITLE_MAX_LENGTH
                ? content.substring(0, TITLE_MAX_LENGTH) + "…" : content);
        }
        update.setUpdateBy(userName);
        update.setUpdateTime(new Date());
        sessionMapper.updateSessionOnMessage(update);
    }

    private CsChatSendResult fail(String errorCode, String sessionUuid)
    {
        CsChatSendResult result = new CsChatSendResult();
        result.setSuccess(false);
        result.setSessionUuid(sessionUuid);
        result.setErrorCode(errorCode);
        result.setErrorMessage(toUserMessage(errorCode));
        return result;
    }

    /**
     * 错误码 → 用户可读中文文案，集中一处
     */
    private String toUserMessage(String errorCode)
    {
        if (StringUtils.isBlank(errorCode))
        {
            return "客服服务异常";
        }
        if (DISABLED.equals(errorCode))
        {
            return "客服功能未启用";
        }
        if (NO_KEY.equals(errorCode))
        {
            return "客服服务未配置，请联系管理员";
        }
        if (EMPTY_INPUT.equals(errorCode))
        {
            return "请输入咨询内容";
        }
        if (TOO_LONG.equals(errorCode))
        {
            return "咨询内容过长，单次最多 " + properties.getMaxInputLength() + " 字";
        }
        if (TIMEOUT.equals(errorCode))
        {
            return "客服响应超时，请稍后重试";
        }
        if (PARSE.equals(errorCode))
        {
            return "客服响应解析失败";
        }
        if (errorCode.startsWith(HTTP_PREFIX))
        {
            String status = errorCode.substring(HTTP_PREFIX.length());
            if ("401".equals(status))
            {
                return "客服认证失败，请检查密钥配置";
            }
            if ("429".equals(status))
            {
                return "客服请求过于频繁，请稍后再试";
            }
            return "客服服务暂时不可用（HTTP " + status + "）";
        }
        return "客服服务异常";
    }
}

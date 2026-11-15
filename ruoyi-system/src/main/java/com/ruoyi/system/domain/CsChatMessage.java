package com.ruoyi.system.domain;

import org.apache.commons.lang3.builder.ToStringBuilder;
import org.apache.commons.lang3.builder.ToStringStyle;
import com.ruoyi.common.core.domain.BaseEntity;

/**
 * 客服对话消息留痕表 cs_chat_message
 *
 * @author ruoyi
 */
public class CsChatMessage extends BaseEntity
{
    private static final long serialVersionUID = 1L;

    /** 消息ID */
    private Long messageId;

    /** 会话ID */
    private Long sessionId;

    /** 会话唯一标识 */
    private String sessionUuid;

    /** 所属用户ID */
    private Long userId;

    /** 用户名称 */
    private String userName;

    /** 消息角色（user提问 assistant回答） */
    private String role;

    /** 消息内容 */
    private String content;

    /** 调用结果（0成功 1失败） */
    private String status;

    /** 失败错误说明 */
    private String errorMsg;

    /** 使用的模型 */
    private String model;

    /** 输入令牌数 */
    private Integer promptTokens;

    /** 输出令牌数 */
    private Integer completionTokens;

    /** 出站耗时（毫秒） */
    private Long costTime;

    /** 操作来源IP */
    private String ipAddr;

    public Long getMessageId()
    {
        return messageId;
    }

    public void setMessageId(Long messageId)
    {
        this.messageId = messageId;
    }

    public Long getSessionId()
    {
        return sessionId;
    }

    public void setSessionId(Long sessionId)
    {
        this.sessionId = sessionId;
    }

    public String getSessionUuid()
    {
        return sessionUuid;
    }

    public void setSessionUuid(String sessionUuid)
    {
        this.sessionUuid = sessionUuid;
    }

    public Long getUserId()
    {
        return userId;
    }

    public void setUserId(Long userId)
    {
        this.userId = userId;
    }

    public String getUserName()
    {
        return userName;
    }

    public void setUserName(String userName)
    {
        this.userName = userName;
    }

    public String getRole()
    {
        return role;
    }

    public void setRole(String role)
    {
        this.role = role;
    }

    public String getContent()
    {
        return content;
    }

    public void setContent(String content)
    {
        this.content = content;
    }

    public String getStatus()
    {
        return status;
    }

    public void setStatus(String status)
    {
        this.status = status;
    }

    public String getErrorMsg()
    {
        return errorMsg;
    }

    public void setErrorMsg(String errorMsg)
    {
        this.errorMsg = errorMsg;
    }

    public String getModel()
    {
        return model;
    }

    public void setModel(String model)
    {
        this.model = model;
    }

    public Integer getPromptTokens()
    {
        return promptTokens;
    }

    public void setPromptTokens(Integer promptTokens)
    {
        this.promptTokens = promptTokens;
    }

    public Integer getCompletionTokens()
    {
        return completionTokens;
    }

    public void setCompletionTokens(Integer completionTokens)
    {
        this.completionTokens = completionTokens;
    }

    public Long getCostTime()
    {
        return costTime;
    }

    public void setCostTime(Long costTime)
    {
        this.costTime = costTime;
    }

    public String getIpAddr()
    {
        return ipAddr;
    }

    public void setIpAddr(String ipAddr)
    {
        this.ipAddr = ipAddr;
    }

    @Override
    public String toString()
    {
        return new ToStringBuilder(this, ToStringStyle.MULTI_LINE_STYLE)
            .append("messageId", getMessageId())
            .append("sessionId", getSessionId())
            .append("sessionUuid", getSessionUuid())
            .append("userId", getUserId())
            .append("userName", getUserName())
            .append("role", getRole())
            .append("content", getContent())
            .append("status", getStatus())
            .append("errorMsg", getErrorMsg())
            .append("model", getModel())
            .append("promptTokens", getPromptTokens())
            .append("completionTokens", getCompletionTokens())
            .append("costTime", getCostTime())
            .append("ipAddr", getIpAddr())
            .append("createBy", getCreateBy())
            .append("createTime", getCreateTime())
            .toString();
    }
}

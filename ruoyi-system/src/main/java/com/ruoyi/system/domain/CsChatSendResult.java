package com.ruoyi.system.domain;

import org.apache.commons.lang3.builder.ToStringBuilder;
import org.apache.commons.lang3.builder.ToStringStyle;

/**
 * 客服对话受理结果
 * 
 * @author ruoyi
 */
public class CsChatSendResult
{
    /** 会话标识 */
    private String sessionUuid;

    /** 回复消息ID */
    private Long messageId;

    /** 回复内容 */
    private String replyContent;

    /** 使用的模型 */
    private String model;

    /** 消耗时间（毫秒） */
    private long costTime;

    /** 提示词token数 */
    private int promptTokens;

    /** 回答词token数 */
    private int completionTokens;

    /** 是否受理成功 */
    private boolean success;

    /** 失败错误码 */
    private String errorCode;

    /** 失败可读提示 */
    private String errorMessage;

    public String getSessionUuid()
    {
        return sessionUuid;
    }

    public void setSessionUuid(String sessionUuid)
    {
        this.sessionUuid = sessionUuid;
    }

    public Long getMessageId()
    {
        return messageId;
    }

    public void setMessageId(Long messageId)
    {
        this.messageId = messageId;
    }

    public String getReplyContent()
    {
        return replyContent;
    }

    public void setReplyContent(String replyContent)
    {
        this.replyContent = replyContent;
    }

    public String getModel()
    {
        return model;
    }

    public void setModel(String model)
    {
        this.model = model;
    }

    public long getCostTime()
    {
        return costTime;
    }

    public void setCostTime(long costTime)
    {
        this.costTime = costTime;
    }

    public int getPromptTokens()
    {
        return promptTokens;
    }

    public void setPromptTokens(int promptTokens)
    {
        this.promptTokens = promptTokens;
    }

    public int getCompletionTokens()
    {
        return completionTokens;
    }

    public void setCompletionTokens(int completionTokens)
    {
        this.completionTokens = completionTokens;
    }

    public boolean isSuccess()
    {
        return success;
    }

    public void setSuccess(boolean success)
    {
        this.success = success;
    }

    public String getErrorCode()
    {
        return errorCode;
    }

    public void setErrorCode(String errorCode)
    {
        this.errorCode = errorCode;
    }

    public String getErrorMessage()
    {
        return errorMessage;
    }

    public void setErrorMessage(String errorMessage)
    {
        this.errorMessage = errorMessage;
    }

    @Override
    public String toString()
    {
        return new ToStringBuilder(this, ToStringStyle.MULTI_LINE_STYLE).append("sessionUuid", getSessionUuid())
            .append("messageId", getMessageId()).append("replyContent", getReplyContent())
            .append("model", getModel()).append("costTime", getCostTime())
            .append("promptTokens", getPromptTokens()).append("completionTokens", getCompletionTokens())
            .append("success", isSuccess()).append("errorCode", getErrorCode())
            .append("errorMessage", getErrorMessage()).toString();
    }
}

package com.ruoyi.system.service.client;

/**
 * DeepSeek 调用结果
 *
 * @author ruoyi
 */
public class DeepSeekResult
{
    /** 调用是否成功 */
    private final boolean success;

    /** 回答内容 */
    private final String content;

    /** 实际使用的模型 */
    private final String model;

    /** 输入令牌数 */
    private final int promptTokens;

    /** 输出令牌数 */
    private final int completionTokens;

    /** 出站耗时（毫秒） */
    private final long costTime;

    /** 错误编码 */
    private final String errorCode;

    /** 错误说明（不含密钥等敏感信息） */
    private final String errorMessage;

    private DeepSeekResult(boolean success, String content, String model, int promptTokens, int completionTokens,
            long costTime, String errorCode, String errorMessage)
    {
        this.success = success;
        this.content = content;
        this.model = model;
        this.promptTokens = promptTokens;
        this.completionTokens = completionTokens;
        this.costTime = costTime;
        this.errorCode = errorCode;
        this.errorMessage = errorMessage;
    }

    public static DeepSeekResult ok(String content, String model, int promptTokens, int completionTokens, long costTime)
    {
        return new DeepSeekResult(true, content, model, promptTokens, completionTokens, costTime, null, null);
    }

    public static DeepSeekResult fail(String errorCode, String errorMessage, long costTime)
    {
        return new DeepSeekResult(false, null, null, 0, 0, costTime, errorCode, errorMessage);
    }

    public boolean isSuccess()
    {
        return success;
    }

    public String getContent()
    {
        return content;
    }

    public String getModel()
    {
        return model;
    }

    public int getPromptTokens()
    {
        return promptTokens;
    }

    public int getCompletionTokens()
    {
        return completionTokens;
    }

    public long getCostTime()
    {
        return costTime;
    }

    public String getErrorCode()
    {
        return errorCode;
    }

    public String getErrorMessage()
    {
        return errorMessage;
    }
}

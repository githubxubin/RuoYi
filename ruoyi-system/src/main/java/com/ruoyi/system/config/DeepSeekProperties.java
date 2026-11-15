package com.ruoyi.system.config;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.stereotype.Component;

/**
 * DeepSeek 客服对话配置属性
 *
 * @author ruoyi
 */
@Component
@ConfigurationProperties(prefix = "deepseek")
public class DeepSeekProperties
{
    /** 是否启用客服对话 */
    private boolean enabled = true;

    /** 接口基础地址 */
    private String baseUrl = "https://api.deepseek.com";

    /** 接口密钥，仅允许从配置文件注入 */
    private String apiKey = "";

    /** 模型名称 */
    private String model = "deepseek-chat";

    /** 请求超时时间（毫秒） */
    private Long timeoutMs = 30000L;

    /** 携带的历史消息条数上限 */
    private int maxHistory = 10;

    /** 单条提问长度上限 */
    private int maxInputLength = 2000;

    /** 系统提示词 */
    private String systemPrompt = "你是企业内部业务系统的客服助手。请用简体中文，简洁、准确、礼貌地回答用户关于系统使用、功能和流程的问题。不确定的内容明确说明未知，不要编造。不要在对话中索取或复述密码、令牌、身份证号等敏感信息。";

    public boolean isEnabled()
    {
        return enabled;
    }

    public void setEnabled(boolean enabled)
    {
        this.enabled = enabled;
    }

    public String getBaseUrl()
    {
        return baseUrl;
    }

    public void setBaseUrl(String baseUrl)
    {
        this.baseUrl = baseUrl;
    }

    public String getApiKey()
    {
        return apiKey;
    }

    public void setApiKey(String apiKey)
    {
        this.apiKey = apiKey;
    }

    public String getModel()
    {
        return model;
    }

    public void setModel(String model)
    {
        this.model = model;
    }

    public Long getTimeoutMs()
    {
        return timeoutMs;
    }

    public void setTimeoutMs(Long timeoutMs)
    {
        this.timeoutMs = timeoutMs;
    }

    public int getMaxHistory()
    {
        return maxHistory;
    }

    public void setMaxHistory(int maxHistory)
    {
        this.maxHistory = maxHistory;
    }

    public int getMaxInputLength()
    {
        return maxInputLength;
    }

    public void setMaxInputLength(int maxInputLength)
    {
        this.maxInputLength = maxInputLength;
    }

    public String getSystemPrompt()
    {
        return systemPrompt;
    }

    public void setSystemPrompt(String systemPrompt)
    {
        this.systemPrompt = systemPrompt;
    }
}

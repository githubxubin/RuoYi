package com.ruoyi.system.service.client;

/**
 * DeepSeek 对话消息
 *
 * @author ruoyi
 */
public class DeepSeekMessage
{
    /** 消息角色（user/assistant/system） */
    private String role;

    /** 消息内容 */
    private String content;

    public DeepSeekMessage()
    {
    }

    public DeepSeekMessage(String role, String content)
    {
        this.role = role;
        this.content = content;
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
}

package com.ruoyi.system.domain;

import java.util.Date;
import org.apache.commons.lang3.builder.ToStringBuilder;
import org.apache.commons.lang3.builder.ToStringStyle;
import com.ruoyi.common.annotation.Excel;
import com.ruoyi.common.annotation.Excel.ColumnType;
import com.ruoyi.common.core.domain.BaseEntity;

/**
 * 客服对话会话表 cs_chat_session
 *
 * @author ruoyi
 */
public class CsChatSession extends BaseEntity
{
    private static final long serialVersionUID = 1L;

    /** 会话ID */
    @Excel(name = "会话序号", cellType = ColumnType.NUMERIC)
    private Long sessionId;

    /** 会话唯一标识 */
    @Excel(name = "会话标识")
    private String sessionUuid;

    /** 所属用户ID */
    private Long userId;

    /** 用户名称 */
    @Excel(name = "用户名称")
    private String userName;

    /** 部门名称 */
    @Excel(name = "部门名称")
    private String deptName;

    /** 会话标题（首条提问生成） */
    @Excel(name = "会话标题")
    private String title;

    /** 会话状态（0进行中 1已结束） */
    @Excel(name = "会话状态", readConverterExp = "0=进行中,1=已结束")
    private String status;

    /** 消息条数 */
    @Excel(name = "消息条数", cellType = ColumnType.NUMERIC)
    private Integer msgCount;

    /** 最后一条消息时间 */
    @Excel(name = "最后消息时间", width = 30, dateFormat = "yyyy-MM-dd HH:mm:ss")
    private Date lastMessageTime;

    /** 删除标志（0存在 2删除） */
    @Excel(name = "状态", readConverterExp = "0=正常,2=已删除")
    private String delFlag;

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

    public String getDeptName()
    {
        return deptName;
    }

    public void setDeptName(String deptName)
    {
        this.deptName = deptName;
    }

    public String getTitle()
    {
        return title;
    }

    public void setTitle(String title)
    {
        this.title = title;
    }

    public String getStatus()
    {
        return status;
    }

    public void setStatus(String status)
    {
        this.status = status;
    }

    public Integer getMsgCount()
    {
        return msgCount;
    }

    public void setMsgCount(Integer msgCount)
    {
        this.msgCount = msgCount;
    }

    public Date getLastMessageTime()
    {
        return lastMessageTime;
    }

    public void setLastMessageTime(Date lastMessageTime)
    {
        this.lastMessageTime = lastMessageTime;
    }

    public String getDelFlag()
    {
        return delFlag;
    }

    public void setDelFlag(String delFlag)
    {
        this.delFlag = delFlag;
    }

    @Override
    public String toString()
    {
        return new ToStringBuilder(this, ToStringStyle.MULTI_LINE_STYLE)
            .append("sessionId", getSessionId())
            .append("sessionUuid", getSessionUuid())
            .append("userId", getUserId())
            .append("userName", getUserName())
            .append("deptName", getDeptName())
            .append("title", getTitle())
            .append("status", getStatus())
            .append("msgCount", getMsgCount())
            .append("lastMessageTime", getLastMessageTime())
            .append("delFlag", getDelFlag())
            .append("createBy", getCreateBy())
            .append("createTime", getCreateTime())
            .append("updateBy", getUpdateBy())
            .append("updateTime", getUpdateTime())
            .append("remark", getRemark())
            .toString();
    }
}

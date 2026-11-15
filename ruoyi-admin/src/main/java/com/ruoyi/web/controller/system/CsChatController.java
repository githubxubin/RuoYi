package com.ruoyi.web.controller.system;

import java.util.List;
import org.apache.shiro.authz.annotation.RequiresPermissions;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Controller;
import org.springframework.ui.ModelMap;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseBody;
import com.ruoyi.common.annotation.RepeatSubmit;
import com.ruoyi.common.core.controller.BaseController;
import com.ruoyi.common.core.domain.AjaxResult;
import com.ruoyi.common.core.domain.entity.SysDept;
import com.ruoyi.common.core.page.TableDataInfo;
import com.ruoyi.common.utils.ShiroUtils;
import com.ruoyi.common.utils.StringUtils;
import com.ruoyi.system.domain.CsChatSession;
import com.ruoyi.system.domain.CsChatSendResult;
import com.ruoyi.system.service.ICsChatQueryService;
import com.ruoyi.system.service.ICsChatService;

/**
 * 客服对话 信息操作处理
 * 
 * @author ruoyi
 */
@Controller
@RequestMapping("/system/cschat")
public class CsChatController extends BaseController
{
    private String prefix = "system/cschat";

    @Autowired
    private ICsChatService csChatService;

    @Autowired
    private ICsChatQueryService csChatQueryService;

    /**
     * 客服面板页（仅登录，悬浮入口与 iframe 打开共用）
     */
    @GetMapping("/panel")
    public String panel(String sessionUuid, ModelMap mmap)
    {
        mmap.put("sessionUuid", StringUtils.nvl(sessionUuid, ""));
        return prefix + "/chat";
    }

    /**
     * 发送咨询：身份一律取自 Shiro，绝不接收请求参数 userId
     */
    @RepeatSubmit
    @PostMapping("/send")
    @ResponseBody
    public AjaxResult send(String sessionUuid, String content)
    {
        CsChatSendResult result = csChatService.send(sessionUuid, content, ShiroUtils.getUserId(),
            ShiroUtils.getLoginName(), getDeptName(), ShiroUtils.getIp());
        if (result.isSuccess())
        {
            return AjaxResult.success(result);
        }
        // 失败时除中文 msg 外仍回传受理结果：会话可能已建/已落用户行，前端需保住 sessionUuid 与输入文本
        AjaxResult ajax = AjaxResult.error(result.getErrorMessage());
        if (StringUtils.isNotEmpty(result.getSessionUuid()))
        {
            ajax.put(AjaxResult.DATA_TAG, result);
        }
        return ajax;
    }

    /**
     * 拉取会话消息（归属校验在 service 内完成）
     */
    @PostMapping("/messages")
    @ResponseBody
    public AjaxResult messages(String sessionUuid)
    {
        return AjaxResult.success(csChatService.listMessages(sessionUuid, ShiroUtils.getUserId()));
    }

    /**
     * 我的客服会话页
     */
    @RequiresPermissions("system:cschat:view")
    @GetMapping("/history")
    public String history()
    {
        return prefix + "/session";
    }

    /**
     * 我的会话列表：userId 由 Shiro 取值后强制覆盖，用户过滤靠 SQL 硬编码
     */
    @RequiresPermissions("system:cschat:view")
    @PostMapping("/mySessions")
    @ResponseBody
    public TableDataInfo mySessions(CsChatSession session)
    {
        session.setUserId(ShiroUtils.getUserId());
        startPage();
        List<CsChatSession> list = csChatQueryService.selectMySessionList(session);
        return getDataTable(list);
    }

    /**
     * 会话明细页（先做归属校验，越权抛 ServiceException）
     */
    @GetMapping("/detail")
    public String detail(String sessionUuid, ModelMap mmap)
    {
        mmap.put("messages", csChatService.listMessages(sessionUuid, ShiroUtils.getUserId()));
        mmap.put("sessionUuid", StringUtils.nvl(sessionUuid, ""));
        return prefix + "/detail";
    }

    /**
     * 部门名可能为空（用户未挂部门），落库前判空
     */
    private String getDeptName()
    {
        SysDept dept = ShiroUtils.getSysUser().getDept();
        return StringUtils.isNull(dept) ? "" : dept.getDeptName();
    }
}

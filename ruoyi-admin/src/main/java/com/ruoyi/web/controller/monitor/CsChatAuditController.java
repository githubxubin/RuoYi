package com.ruoyi.web.controller.monitor;

import java.util.Collections;
import java.util.List;
import org.apache.shiro.authz.annotation.RequiresPermissions;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Controller;
import org.springframework.ui.ModelMap;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseBody;
import com.ruoyi.common.annotation.Log;
import com.ruoyi.common.core.controller.BaseController;
import com.ruoyi.common.core.domain.AjaxResult;
import com.ruoyi.common.core.page.TableDataInfo;
import com.ruoyi.common.enums.BusinessType;
import com.ruoyi.common.utils.StringUtils;
import com.ruoyi.common.utils.poi.ExcelUtil;
import com.ruoyi.system.domain.CsChatMessage;
import com.ruoyi.system.domain.CsChatSession;
import com.ruoyi.system.service.ICsChatQueryService;

/**
 * 客服对话留痕审计
 * 
 * @author ruoyi
 */
@Controller
@RequestMapping("/monitor/csaudit")
public class CsChatAuditController extends BaseController
{
    private String prefix = "monitor/csaudit";

    @Autowired
    private ICsChatQueryService csChatQueryService;

    @RequiresPermissions("monitor:csaudit:view")
    @GetMapping()
    public String csaudit()
    {
        return prefix + "/audit";
    }

    @RequiresPermissions("monitor:csaudit:list")
    @PostMapping("/list")
    @ResponseBody
    public TableDataInfo list(CsChatSession session)
    {
        startPage();
        List<CsChatSession> list = csChatQueryService.selectAuditSessionList(session);
        return getDataTable(list);
    }

    @RequiresPermissions("monitor:csaudit:list")
    @PostMapping("/messages")
    @ResponseBody
    public TableDataInfo messages(String sessionUuid)
    {
        if (StringUtils.isEmpty(sessionUuid))
        {
            // 标识缺失时返回空集，避免会话明细退化成全库消息列表
            return getDataTable(Collections.emptyList());
        }
        CsChatMessage message = new CsChatMessage();
        message.setSessionUuid(sessionUuid);
        startPage();
        List<CsChatMessage> list = csChatQueryService.selectAuditMessageList(message);
        return getDataTable(list);
    }

    @RequiresPermissions("monitor:csaudit:detail")
    @GetMapping("/detail")
    public String detail(String sessionUuid, ModelMap mmap)
    {
        // 键名不能叫 session：Thymeleaf 的隐式对象 session 是 HttpSession，会覆盖模型属性导致取不到值
        mmap.put("csSession", csChatQueryService.selectSessionByUuid(sessionUuid));
        return prefix + "/detail";
    }

    @RequiresPermissions("monitor:csaudit:export")
    @PostMapping("/export")
    @ResponseBody
    public AjaxResult export(CsChatSession session)
    {
        List<CsChatSession> list = csChatQueryService.selectAuditSessionList(session);
        ExcelUtil<CsChatSession> util = new ExcelUtil<CsChatSession>(CsChatSession.class);
        return util.exportExcel(list, "客服对话审计数据");
    }

    @RequiresPermissions("monitor:csaudit:remove")
    @Log(title = "客服对话审计", businessType = BusinessType.DELETE)
    @PostMapping("/remove")
    @ResponseBody
    public AjaxResult remove(String ids)
    {
        return toAjax(csChatQueryService.deleteSessionByIds(ids));
    }
}

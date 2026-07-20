!include "MUI2.nsh"

!define HCODE_USER_DATA "$APPDATA\HCode"
!define HCODE_UPGRADE_BACKUP "$APPDATA\HCode.upgrade-backup"

!macro customInit
  ; Snapshot user data before electron-builder removes the previous application.
  ; Robocopy exit codes 0-7 are successful; junction traversal is disabled.
  IfFileExists "${HCODE_USER_DATA}\*.*" 0 no_upgrade_snapshot
    RMDir /r "${HCODE_UPGRADE_BACKUP}"
    nsExec::ExecToStack '"$SYSDIR\robocopy.exe" "${HCODE_USER_DATA}" "${HCODE_UPGRADE_BACKUP}" /E /COPY:DAT /DCOPY:DAT /R:2 /W:1 /XJ'
    Pop $0
    Pop $1
    IntCmp $0 8 snapshot_failed snapshot_succeeded snapshot_failed

  snapshot_succeeded:
    FileOpen $0 "${HCODE_USER_DATA}\upgrade-pending" w
    FileWrite $0 "installed"
    FileClose $0
    Goto no_upgrade_snapshot

  snapshot_failed:
    RMDir /r "${HCODE_UPGRADE_BACKUP}"
    MessageBox MB_ICONSTOP "无法备份 HCode 用户数据，安装已中止。请确认磁盘空间和目录权限后重试。"
    Abort

  no_upgrade_snapshot:
!macroend

!macro customInstall
  ; electron-builder protocols are macOS metadata. Register hcode:// for Windows.
  WriteRegStr HKCU "Software\Classes\hcode" "" "URL:HCode Link"
  WriteRegStr HKCU "Software\Classes\hcode" "URL Protocol" ""
  WriteRegStr HKCU "Software\Classes\hcode\DefaultIcon" "" '"$INSTDIR\${APP_EXECUTABLE_FILENAME}",0'
  WriteRegStr HKCU "Software\Classes\hcode\shell\open\command" "" '"$INSTDIR\${APP_EXECUTABLE_FILENAME}" "%1"'
!macroend

!macro customUnWelcomePage
  !define MUI_WELCOMEPAGE_TITLE "卸载 HCode"
  !define MUI_WELCOMEPAGE_TEXT "默认仅删除应用程序，保留 Provider、Secret 引用、项目任务和自动化配置。下一页可以选择同时删除全部 HCode 用户数据。"
  !insertmacro MUI_UNPAGE_WELCOME
  !insertmacro MUI_UNPAGE_COMPONENTS
!macroend

!macro customUnInstallSection
  Section "-un.Remove HCode registrations"
    DeleteRegKey HKCU "Software\Classes\hcode"
  SectionEnd

  Section /o "un.同时删除 HCode 用户数据" SEC_REMOVE_USER_DATA
    RMDir /r "${HCODE_USER_DATA}"
    RMDir /r "${HCODE_UPGRADE_BACKUP}"
    RMDir /r "$LOCALAPPDATA\HCode"
  SectionEnd
!macroend

!macro customUnInit
  ; /T terminates the packaged Runtime child without killing unrelated codex.exe processes.
  nsExec::ExecToLog '"$SYSDIR\taskkill.exe" /IM "${APP_EXECUTABLE_FILENAME}" /T /F'
!macroend

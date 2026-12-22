Unicode True
RequestExecutionLevel user
Name "留一手 · 本机助手"
OutFile "StoneSide-Helper-x64.exe"
InstallDir "$LOCALAPPDATA\Programs\StoneSideHelper"
SetCompressor /SOLID lzma
BrandingText "StoneSide Web  0.2-preview.4"
!define MUI_ICON "..\helper\StoneSide.ico"
!include "MUI2.nsh"
!include "FileFunc.nsh"
!include "LogicLib.nsh"
!insertmacro MUI_PAGE_INSTFILES
!define MUI_FINISHPAGE_RUN
!define MUI_FINISHPAGE_RUN_FUNCTION StartHelper
!define MUI_FINISHPAGE_RUN_TEXT "打开本机助手，配置 KataGo"
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "SimpChinese"
Function StartHelper
  Exec '"$INSTDIR\py\pythonw.exe" -B "$INSTDIR\engine\helper.py"'
FunctionEnd
Section
  SetOutPath "$INSTDIR"
  File /r "..\helper\*.*"
  WriteUninstaller "$INSTDIR\Uninstall.exe"
  ${GetParameters} $0
  ClearErrors
  ${GetOptions} $0 "/TEST" $1
  ${If} ${Errors}
    CreateShortCut "$SMPROGRAMS\留一手本机助手.lnk" "$INSTDIR\py\pythonw.exe" '-B "$INSTDIR\engine\helper.py"' "$INSTDIR\StoneSide.ico"
    WriteRegStr HKCU "Software\Classes\stoneside" "" "URL:StoneSide"
    WriteRegStr HKCU "Software\Classes\stoneside" "URL Protocol" ""
    WriteRegStr HKCU "Software\Classes\stoneside\shell\open\command" "" '"$INSTDIR\py\pythonw.exe" -B "$INSTDIR\engine\helper.py"'
    WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\StoneSideHelper" "DisplayName" "留一手 · 本机助手"
    WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\StoneSideHelper" "DisplayVersion" "0.2-preview.4"
    WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\StoneSideHelper" "UninstallString" '"$INSTDIR\Uninstall.exe"'
    WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\StoneSideHelper" "InstallLocation" "$INSTDIR"
  ${EndIf}
SectionEnd
Section "Uninstall"
  ReadRegStr $0 HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\StoneSideHelper" "InstallLocation"
  ${If} $0 == "$INSTDIR"
    Delete "$SMPROGRAMS\留一手本机助手.lnk"
    DeleteRegKey HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\StoneSideHelper"
    ReadRegStr $1 HKCU "Software\Classes\stoneside\shell\open\command" ""
    ${If} $1 == '"$INSTDIR\py\pythonw.exe" -B "$INSTDIR\engine\helper.py"'
      DeleteRegKey HKCU "Software\Classes\stoneside"
    ${EndIf}
  ${EndIf}
  !include "remove.nsh"
  Delete "$INSTDIR\Uninstall.exe"
  RMDir "$INSTDIR"
SectionEnd

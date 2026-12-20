Unicode True
RequestExecutionLevel user
Name "留一手"
OutFile "StoneSide-Setup-x64.exe"
InstallDir "$LOCALAPPDATA\Programs\StoneSide"
SetCompressor /SOLID lzma
SetCompressorDictSize 16
ShowInstDetails nevershow
BrandingText "StoneSide  ·  0.11"
VIProductVersion "0.11.0.0"
VIAddVersionKey "ProductName" "留一手"
VIAddVersionKey "FileDescription" "StoneSide · KataGo 离线围棋"
VIAddVersionKey "FileVersion" "0.11.0"
VIAddVersionKey "LegalCopyright" "OneMove Contributors"
!define MUI_ICON "StoneSide\StoneSide.ico"
!define MUI_UNICON "StoneSide\StoneSide.ico"
!include "MUI2.nsh"
!include "FileFunc.nsh"
!include "LogicLib.nsh"
!define MUI_WELCOMEPAGE_TITLE "欢迎安装《留一手》"
!define MUI_WELCOMEPAGE_TEXT "八位棋伴，八处风景。$\r$\n$\r$\n内置 KataGo、棋力模型和语音，安装后可以离线下棋。推荐使用支持 AVX2 的 64 位 Windows 电脑。$\r$\n$\r$\n升级前请关闭旧版的本机服务窗口。"
!insertmacro MUI_PAGE_WELCOME
!define MUI_PAGE_CUSTOMFUNCTION_LEAVE CheckFolder
!insertmacro MUI_PAGE_DIRECTORY
!insertmacro MUI_PAGE_INSTFILES
!define MUI_FINISHPAGE_RUN
!define MUI_FINISHPAGE_RUN_FUNCTION StartGame
!define MUI_FINISHPAGE_RUN_TEXT "打开留一手"
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "SimpChinese"

Function StartGame
  Exec '"$INSTDIR\py\python.exe" -B "$INSTDIR\engine\server.py"'
FunctionEnd

Function CheckFolder
  IfFileExists "$INSTDIR\engine\server.py" 0 +2
  IfFileExists "$INSTDIR\StoneSide.ico" done
  IfFileExists "$INSTDIR\*.*" 0 done
  MessageBox MB_ICONEXCLAMATION "请选择空文件夹或已有的留一手安装目录。"
  Abort
  done:
FunctionEnd

Section "留一手"
  SetShellVarContext current
  SetOutPath "$INSTDIR"
  !include "files.nsh"
  WriteUninstaller "$INSTDIR\Uninstall.exe"
  ${GetParameters} $0
  ClearErrors
  ${GetOptions} $0 "/TEST" $1
  ${If} ${Errors}
    CreateShortCut "$DESKTOP\留一手.lnk" "$INSTDIR\py\python.exe" '-B "$INSTDIR\engine\server.py"' "$INSTDIR\StoneSide.ico"
    CreateShortCut "$SMPROGRAMS\留一手.lnk" "$INSTDIR\py\python.exe" '-B "$INSTDIR\engine\server.py"' "$INSTDIR\StoneSide.ico"
    WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\StoneSide" "DisplayName" "留一手 · StoneSide"
    WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\StoneSide" "DisplayVersion" "0.11.0"
    WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\StoneSide" "Publisher" "OneMove Contributors"
    WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\StoneSide" "UninstallString" '"$INSTDIR\Uninstall.exe"'
    WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\StoneSide" "InstallLocation" "$INSTDIR"
  ${EndIf}
SectionEnd

Section "Uninstall"
  SetShellVarContext current
  ReadRegStr $0 HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\StoneSide" "InstallLocation"
  ${If} $0 == "$INSTDIR"
    Delete "$DESKTOP\留一手.lnk"
    Delete "$SMPROGRAMS\留一手.lnk"
    DeleteRegKey HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\StoneSide"
  ${EndIf}
  !include "remove.nsh"
  Delete "$INSTDIR\Uninstall.exe"
  RMDir "$INSTDIR"
SectionEnd

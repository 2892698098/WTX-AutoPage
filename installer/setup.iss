; ============================================================
;  检测对照与交互报告 (InspectStudio) —— Inno Setup 安装脚本
;  与 PPT 填写向导完全独立安装、独立运行、独立数据目录
; ============================================================

#define AppName "检测对照与交互报告"
#define AppExe "InspectStudio.exe"
#ifndef AppVersion
  #define AppVersion "2.0.0"
#endif
#define AppPublisher "JONVIS 匠选"
#define AppId "{{D4B92E71-5C83-4F18-9A64-8E2D71B3C509}"

[Setup]
AppId={#AppId}
AppName={#AppName}
AppVersion={#AppVersion}
AppVerName={#AppName} {#AppVersion}
AppPublisher={#AppPublisher}
VersionInfoVersion={#AppVersion}
VersionInfoDescription={#AppName} 安装程序
VersionInfoCompany={#AppPublisher}
VersionInfoProductName={#AppName}

DefaultDirName={autopf}\InspectStudio
DefaultGroupName={#AppName}
DisableProgramGroupPage=yes
DisableDirPage=auto

PrivilegesRequired=lowest
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
MinVersion=10.0

OutputDir=..\release
OutputBaseFilename=InspectStudio-Setup-{#AppVersion}
SetupIconFile=..\src\InspectStudio\assets\app.ico
UninstallDisplayIcon={app}\{#AppExe}
UninstallDisplayName={#AppName}

WizardStyle=modern
DisableWelcomePage=no
WizardSizePercent=110
WizardImageFile=art\wiz_100.bmp,art\wiz_150.bmp,art\wiz_200.bmp
WizardSmallImageFile=art\wizsmall_100.bmp,art\wizsmall_150.bmp,art\wizsmall_200.bmp
WizardImageStretch=yes

Compression=lzma2/ultra64
SolidCompression=yes
LZMAUseSeparateProcess=yes
SetupLogging=yes
CloseApplications=yes
RestartApplications=no
AllowNoIcons=yes

[Languages]
Name: "chinese"; MessagesFile: "lang\ChineseSimplified.isl"

[Tasks]
Name: "desktopicon"; Description: "创建桌面快捷方式（检测对照与交互报告）"; GroupDescription: "附加任务："; Flags: checkedonce

[InstallDelete]
Type: filesandordirs; Name: "{app}\runtime"

[Files]
Source: "..\publish\win-x64\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs createallsubdirs
Source: "prereq\MicrosoftEdgeWebView2Setup.exe"; DestDir: "{tmp}"; Flags: deleteafterinstall; Check: not HasWebView2

[Icons]
Name: "{group}\{#AppName}"; Filename: "{app}\{#AppExe}"; WorkingDir: "{app}"; IconFilename: "{app}\{#AppExe}"
Name: "{group}\卸载 {#AppName}"; Filename: "{uninstallexe}"
Name: "{autodesktop}\{#AppName}"; Filename: "{app}\{#AppExe}"; WorkingDir: "{app}"; IconFilename: "{app}\{#AppExe}"; Tasks: desktopicon

[Run]
Filename: "{tmp}\MicrosoftEdgeWebView2Setup.exe"; Parameters: "/silent /install"; StatusMsg: "正在安装 WebView2 运行时…"; Flags: waituntilterminated; Check: not HasWebView2
Filename: "{app}\{#AppExe}"; Description: "立即运行 {#AppName}"; Flags: nowait postinstall skipifsilent
Filename: "{app}\{#AppExe}"; Flags: nowait skipifnotsilent

[UninstallDelete]
Type: filesandordirs; Name: "{app}\wwwroot"
Type: filesandordirs; Name: "{app}\runtime"
Type: files; Name: "{app}\InspectStudio.exe"

[Code]
const
  WV2Client = '{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}';

function HasWebView2(): Boolean;
var
  v: String;
begin
  Result := False;
  if RegQueryStringValue(HKLM, 'SOFTWARE\WOW6432Node\Microsoft\EdgeUpdate\Clients\' + WV2Client, 'pv', v) and (v <> '') then
    Result := True
  else if RegQueryStringValue(HKLM, 'SOFTWARE\Microsoft\EdgeUpdate\Clients\' + WV2Client, 'pv', v) and (v <> '') then
    Result := True
  else if RegQueryStringValue(HKCU, 'SOFTWARE\Microsoft\EdgeUpdate\Clients\' + WV2Client, 'pv', v) and (v <> '') then
    Result := True
  else if FileExists(ExpandConstant('{pf32}\Microsoft\EdgeWebView\Application\msedgewebview2.exe')) then
    Result := True
  else if FileExists(ExpandConstant('{pf64}\Microsoft\EdgeWebView\Application\msedgewebview2.exe')) then
    Result := True;
end;

(function(){
"use strict";
// Historical releases are reconstructed from the original template, work notes,
// project conversation, and GitHub commits. Add the next release at the top;
// keep the public summary focused on features that are still available.
const releases=[
 {version:"0.17",title:"하단 화면 정리",changes:["페이지 하단 안내 영역 간소화"]},
 {version:"0.16",title:"차량 제조사 로고 추가",changes:["롤스로이스·마세라티·람보르기니·페라리·벤틀리 제조사 및 단색 리포트 로고 추가"]},
 {version:"0.15",title:"정산 기록 초기화 개선",changes:["연간 기록 초기화 명칭 구분","모든 월간·연간 기록 및 작성 중인 정산을 삭제하는 완전 초기화와 두 번의 확인"]},
 {version:"0.14",title:"연간 유지비 입력 화면 개선",changes:["기타 유지비를 추가했을 때만 관련 비용 합계 표시"]},
 {version:"0.13",title:"기타 유지비 입력 통합",changes:["월간·연간에서 비용 항목 이름과 금액을 자유롭게 입력하고 합산 구분 유지","리포트에 사용자 지정 비용 항목별 금액 표시","오피넷 연결 안내 추가"]},
 {version:"0.12",title:"업데이트 로그 추가",changes:["페이지 하단에서 버전별 변경 사항 확인"]},
 {version:"0.11",title:"오피넷 바로가기 및 PWA 안내",changes:["월간·연간 정산에서 전국 평균 유가 확인하기 버튼 제공","앱 설치 버튼 아래 #PWA 표시"]},
 {version:"0.10",title:"PWA 앱 지원",changes:["스마트폰·PC 앱 설치, 전용 아이콘 및 독립 실행 화면 지원","오프라인 정산·리포트 저장과 자동 사이트 업데이트 지원"]},
 {version:"0.9",title:"글꼴·로고 안정화",changes:["넥슨 Lv.1 고딕 원본과 제조사 로고 자료 배포","리포트 저장 전 글꼴 로딩 확인"]},
 {version:"0.8",title:"첫 화면 및 화면 정리",changes:["월간·연간 정산을 선택하는 메인 화면 추가, 상단 로고로 돌아가기","기본 다크 모드 적용"]},
 {version:"0.7",title:"GitHub Pages 공개 및 운영 자동화",changes:["투어링 로그 웹사이트 공개 및 GitHub Actions 자동 배포 구성"]},
 {version:"0.6",title:"연간 정산 입력 개선",changes:["EV·내연/HEV 월별 직접 입력 자동 계산, 단가·구매량 입력 순서 개선","입력 내용 초기화 및 연간 전체 초기화 추가(월간 원본 보존)","넓은 화면에서 스크롤을 따라가는 정산 리모컨, 연간 브라우저 탭 제목 수정"]},
 {version:"0.5",title:"연간 차량 유지비 추가",changes:["월간 저장 기록을 연간 화면에서 자동 합산","월별 리포트 사진 인식과 수동 입력 지원","고해상도 연간 리포트 및 월간·연간 화면 전환"]},
 {version:"0.4",title:"사용 편의성 및 사이트 안내",changes:["휘발유·경유·LPG 유종 선택 지원","글자 크기 조절 및 의견 제출 링크 추가","글꼴 라이선스·제조사 상표 고지 배치 및 월간 안내 문구 정리"]},
 {version:"0.3",title:"리포트 디자인과 저장",changes:["제조사 로고 선택·등록, 넥슨 Lv.1 고딕 리포트, 라이트·다크 모드","플랫·스큐어모피즘 디자인, 색상 설정, 세로·가로 및 해상도 선택","주행 사진 첨부와 JPEG·PNG·WebP 이미지 저장, 브라우저 정산 저장·불러오기"]},
 {version:"0.2",title:"자동 계산과 비용 항목 확장",changes:["주행거리·하루 평균·전월 대비, 충전·주유량 및 단가 자동 계산과 수동 수정","포인트·할인 차감 전후와 통행료, 사용자 지정 기타 유지비 반영","할부금·보험료·자동차세 등 추가 비용과 유지비 합계 분리"]},
 {version:"0.1",title:"공용 월간 정산 사이트 개발",changes:["전기차용 템플릿을 EV 및 내연/HEV 공용 월간 정산 화면으로 확장","전비·연비 및 구매량 단위 구분, 실시간 리포트 미리보기"]},
 {version:"0.0",title:"초기 차량 유지비 템플릿",changes:["아이오닉 6 월간 정산을 위한 오프라인 HTML 템플릿 제작","숫자 입력 기반 자동 계산과 수정, 주행 사진, 이미지 리포트 저장 기능의 기반 마련"]}
];
if(typeof module!=="undefined"&&module.exports)module.exports=releases;
if(typeof document==="undefined")return;
const button=document.getElementById("updateLogButton"),dialog=document.getElementById("updateLogDialog"),list=document.getElementById("updateLogList"),close=document.getElementById("updateLogClose"),current=document.getElementById("updateLogVersion");
if(!button||!dialog||!list||!close||!current)return;
current.textContent="현재 버전 v"+releases[0].version;
for(const release of releases){
 const item=document.createElement("article");item.className="update-release";
 const heading=document.createElement("h3"),version=document.createElement("span");version.className="update-release-version";version.textContent="v"+release.version;heading.append(version,document.createTextNode(release.title));item.append(heading);
 const changes=document.createElement("ul");for(const change of release.changes){const li=document.createElement("li");li.textContent=change;changes.append(li)}item.append(changes);list.append(item);
}
const dismiss=()=>{if(typeof dialog.close==="function")dialog.close();else dialog.removeAttribute("open");button.focus()};
button.addEventListener("click",()=>{if(typeof dialog.showModal==="function")dialog.showModal();else dialog.setAttribute("open","");dialog.scrollTop=0;close.focus()});
close.addEventListener("click",dismiss);
dialog.addEventListener("click",event=>{if(event.target===dialog){const r=dialog.getBoundingClientRect();if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)dismiss()}});
})();

// 구글 로그인용 클라이언트 ID만 여기에 넣으면 연동이 켜집니다. (만드는 순서: SETUP.md)
// 이 ID는 공개되어도 되는 값입니다. 클라이언트 보안 비밀번호(secret)는 절대 넣지 마세요.
export const CONFIG = {
  googleClientId: '467645179404-vf8sm94u9mn90u0rd1bhqq2qbofqlv76.apps.googleusercontent.com',
};
// name은 새로 만드는 구글 캘린더의 이름으로도 쓰입니다. 해가 바뀌어도 같은 기록을 이어 쓰도록 연도는 edition에만 적습니다
// was는 예전 이름입니다. 그 이름으로 만들어진 캘린더를 계속 찾아 쓰므로 지우면 안 됩니다. 이름을 또 바꾸면 지금 이름을 was에 더합니다
export const APP = { name: '이슈타 고플래너', was: ['이슈타 플래너'], edition: '2027', mark: 'issuuta', sub: '구글 캘린더 스킨', stage: '시험판' };
export const VERSION = '2.17.0';

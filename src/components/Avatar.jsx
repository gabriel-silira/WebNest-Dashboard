export default function Avatar() {
  return (
    <img
      className="avatar avatar--logo"
      src={`${import.meta.env.BASE_URL}webnest-128.png`}
      alt="Logo da WebNest"
    />
  );
}

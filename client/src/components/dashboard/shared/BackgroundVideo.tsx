export default function BackgroundVideo() {
  const isNight = new Date().getHours() >= 18;

  return (
    <video
      autoPlay
      muted
      loop
      style={{
        position: "fixed",
        top: 0,
        left: 0,
        width: "100vw",
        height: "100vh",
        objectFit: "cover",
        zIndex: -1
      }}
      src={isNight ? "/videos/night.mp4" : "/videos/day.mp4"}
    />
  );
}

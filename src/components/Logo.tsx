import Image from "next/image";

export default function Logo({
  className = "",
}: {
  className?: string;
}) {
  return (
    <Image
      src="/brand/logo-square-white.png"
      alt="Pakistani Creative Collective — created by Aneesa Talks"
      width={1080}
      height={1080}
      priority
      className={className}
    />
  );
}
